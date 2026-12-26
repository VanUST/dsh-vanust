/**
 * PURPOSE
 *   One-time browser enrollment for the phone without the launch token, minting the signed session cookie.
 * INPUTS
 *   The persisted signing secret and a temporary Tailscale HTTPS server; optional port arguments.
 * OUTPUTS
 *   A browser cookie enrolled on the phone; exit 1 when the secret or server is unavailable.
 * KEYWORDS
 *   phone enrollment, cookie, signing secret, tailscale, authentication
 *
 * WHY
 *   The panel token changes with every process; the durable credential is the signed
 *   browser cookie. This script mints that cookie from the persisted signing secret and
 *   serves it once over a temporary Tailscale HTTPS listener (8443), so the phone stores
 *   the cookie and then uses the normal tailnet URL. No token is printed or typed.
 *
 * LIMITS
 *   The running server accepts a cookie lifetime no longer than its cookieMaxAgeDays
 *   (default 30). Use --days 29 until the profile is restarted with a longer value.
 *
 * USAGE
 *   node scripts/phone-enroll.mjs [--authority <host>] [--days 29] [--home <path>]
 */
import { createHash, createHmac } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { createServer } from "node:http"
import { homedir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const at = argv.indexOf(name)
  return at === -1 ? fallback : argv[at + 1]
}
const has = (name) => argv.includes(name)
const home = arg("--home", process.env.DSH_HOME || join(homedir(), ".dsh"))
const days = Number(arg("--days", "29"))
const tailscale = process.env.TAILSCALE_BIN || (process.platform === "win32" ? "C:\\Program Files\\Tailscale\\tailscale.exe" : "tailscale")

function authorityFromTailscale() {
  const result = spawnSync(tailscale, ["status", "--json"], { encoding: "utf8" })
  try {
    const name = JSON.parse(result.stdout).Self.DNSName
    return typeof name === "string" ? name.replace(/\.$/, "") : undefined
  } catch {
    return undefined
  }
}
const authority = arg("--authority", authorityFromTailscale())
if (!authority) {
  process.stderr.write("phone-enroll: no tailnet authority; pass --authority\n")
  process.exit(2)
}
const credentialsPath = join(home, ".credentials.yaml")
if (!existsSync(credentialsPath)) {
  process.stderr.write("phone-enroll: no credentials at " + credentialsPath + "\n")
  process.exit(2)
}
const credentials = readFileSync(credentialsPath, "utf8")
const start = credentials.indexOf("client-connection/browser-session:")
if (start === -1) {
  process.stderr.write("phone-enroll: no client-connection/browser-session record\n")
  process.exit(2)
}
const block = credentials.slice(start, start + 2000)
const match = block.match(/secret:\s*([A-Za-z0-9_-]+)/)
if (!match) {
  process.stderr.write("phone-enroll: the browser-session record has no secret\n")
  process.exit(2)
}
const secret = Buffer.from(match[1].replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (match[1].length % 4)) % 4), "base64")
if (secret.length !== 32) {
  process.stderr.write("phone-enroll: the browser-session secret is not 32 bytes\n")
  process.exit(2)
}
const b64url = (buffer) => buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
const now = Date.now()
const expiresAt = now + Math.max(1, days) * 24 * 60 * 60 * 1000
const payload = { version: 1, authority, issuedAt: now, expiresAt }
const body = b64url(Buffer.from(JSON.stringify(payload), "utf8"))
const value = "v1." + body + "." + b64url(createHmac("sha256", secret).update(body).digest())
const name = "dsh-auth-" + b64url(createHash("sha256").update(authority).digest())
const cookie = name + "=" + value + "; Max-Age=" + Math.round((expiresAt - now) / 1000) + "; Path=/; Expires=" + new Date(expiresAt).toUTCString() + "; HttpOnly; SameSite=Strict; Secure"
const server = createServer((_req, res) => {
  res.writeHead(302, {
    "cache-control": "no-store",
    "location": "https://" + authority + "/",
    "set-cookie": cookie,
  })
  res.end()
  cleanup(0)
})
let serveAdded = false
function cleanup(code) {
  try { server.close() } catch {}
  if (serveAdded) spawnSync(tailscale, ["serve", "--https=8443", "off"], { encoding: "utf8" })
  process.exit(code)
}
server.listen(0, "127.0.0.1", () => {
  const port = server.address().port
  const added = spawnSync(tailscale, ["serve", "--bg", "--https=8443", "http://127.0.0.1:" + port], { encoding: "utf8" })
  if (added.status !== 0) {
    process.stderr.write("phone-enroll: could not add the temporary 8443 listener: " + (added.stderr || added.stdout || "unknown") + "\n")
    cleanup(1)
    return
  }
  serveAdded = true
  process.stdout.write("phone-enroll: open this once on the phone: https://" + authority + ":8443/\n")
  process.stdout.write("phone-enroll: waiting for the phone; the listener is removed after the first visit\n")
  setTimeout(() => {
    process.stderr.write("phone-enroll: no visit within 10 minutes; the 8443 listener was removed\n")
    cleanup(1)
  }, 10 * 60 * 1000).unref()
})
if (has("--help")) {
  process.stdout.write("node scripts/phone-enroll.mjs [--authority host] [--days 29] [--home path]\n")
  process.exit(0)
}
