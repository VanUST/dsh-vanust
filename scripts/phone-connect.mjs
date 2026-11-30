#!/usr/bin/env node
/**
 * PURPOSE
 *   Open the running harness in the browser of the phone connected over ADB. `adb reverse
 *   tcp:<port> tcp:<port>` maps the phone's own localhost:<port> to the listener this machine's
 *   browser uses, so nothing has to be bound to a LAN address and no firewall rule is needed.
 *
 *   THE LINK CAN BE A CABLE OR WI-FI. Android's wireless debugging serves the same adb protocol over
 *   the network: `--pair` once (a code shown on the phone, no cable), then `--connect <host:port>` or
 *   `--discover` (mDNS finds the port, which changes whenever wireless debugging is toggled). The
 *   tunnel and the panel are identical; only the transport changes, and the harness keeps listening
 *   on loopback on this machine.
 *
 *   THE TUNNEL IS LOOPBACK-ONLY ON ONE SIDE. On this machine the server stays on 127.0.0.1; on the
 *   phone the reverse listener binds every interface (`::`, bindv6only=0), so while the phone is on
 *   a Wi-Fi network another device there can reach the port too — it still gets 401 without the
 *   session cookie, but the port is not private. Keep the phone off untrusted networks, or accept
 *   that exposure knowingly.
 *
 *   The panel refuses a request without the token URL the server printed at boot, and that URL lives
 *   only in the console. The browser that opened it kept it in its history, so this script takes the
 *   newest one from there and verifies it against the server before handing it to the phone: a stale
 *   token (from an earlier boot) is named instead of being opened into a 401 page.
 *
 * INPUTS
 *   --url <url>      the panel's token URL, when the caller already has it (skips the lookup)
 *   --port <n>       the panel port (default 3080, or $DSH_WEB_PORT)
 *   --serial <id>    the phone to use when several are connected
 *   --pair <host:port> <code>  pair a phone over Wi-Fi once (the code Android's Wireless debugging shows)
 *   --connect <host:port>      use a phone already reachable over the network
 *   --discover                 find the wireless debugging port over mDNS, connect, then continue
 *   --remote <authority>       open the panel through another address (a Tailscale name): the token
 *                              URL is rewritten to `https://<authority>/` for this device
 *   $ANDROID_HOME    Android SDK root: `platform-tools/adb` is taken from it first, else `adb` on PATH
 *   $DSH_HOME        harness home (default ~/.npm/dsh): `start.ps1` leaves the URL it printed at boot
 *                    in `web-url.txt` there, which is the current process's token and nothing older
 *                    (the browser history is the fallback when that file is missing or stale)
 *
 * OUTPUTS
 *   One line per step, then exit 0 when the tunnel exists and the panel was opened on the phone.
 *   A named failure on stderr otherwise: exit 2 (no adb), 3 (no usable device), 4 (no token URL),
 *   5 (the tunnel could not be created), 6 (the phone refused the intent), 7 (pairing failed),
 *   8 (the wireless connection failed). The token is never printed, including inside a failed
 *   command's own error text.
 *
 * BEHAVIOUR ON EDGE CASES
 *   - No device, `unauthorized` or `offline` state: fail with what to do on the phone, never open a
 *     browser on another screen.
 *   - Several usable phones and no `--serial`: fail instead of picking one silently.
 *   - A duplicate `adb reverse` row for the port: removed and re-created, so `reverse --list` holds
 *     exactly one row.
 *   - A URL from an earlier boot (the file is stale, or the history has one): the server answers 401
 *     and the caller is told to take the current line from the server console; nothing is opened.
 *   - `am start` fails: the error carries the command line, so it is caught and replaced — a raw
 *     Node error would print the token into a log that may be published.
 *   - History unreadable (browser running with a locked database, profile elsewhere): copied files
 *     are read from %TEMP% and deleted; a profile that cannot be read is skipped, not fatal.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const argv = process.argv.slice(2)
const flag = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : undefined
}

/** A named failure: the message says what to do, the exit code says which step refused. */
function fail(code, message) {
  process.stderr.write(`${message}\n`)
  process.exit(code)
}

const port = Number(flag('--port') ?? process.env.DSH_WEB_PORT ?? 3080)
if (!Number.isInteger(port) || port < 1 || port > 65535) fail(4, `bad_port: "${flag('--port')}" is not a TCP port`)

/** The adb executable: the SDK's own first, then PATH. A version probe proves it runs. */
function adb() {
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb'
  const roots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT].filter(Boolean)
  for (const candidate of [...roots.map((root) => join(root, 'platform-tools', exe)), 'adb']) {
    try {
      execFileSync(candidate, ['version'], { stdio: 'ignore' })
      return candidate
    } catch {
      // try the next candidate
    }
  }
  return fail(2, 'adb_not_found: no adb in $ANDROID_HOME/platform-tools and none on PATH')
}

/** One entry per attached phone, with the state adb reports (`device`, `unauthorized`, `offline`). */
function devices(bin) {
  return execFileSync(bin, ['devices', '-l'], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('List of devices'))
    .map((line) => {
      const [serial, state] = line.split(/\s+/)
      const model = /model:(\S+)/.exec(line)?.[1]
      return { serial, state, model }
    })
}

/** The browser profiles whose history can hold the URL the panel opened at boot. */
const histories = () => [
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'User Data', 'Default', 'History'),
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Microsoft', 'Edge', 'User Data', 'Default', 'History'),
].filter((path) => path !== undefined && existsSync(path))

/** The URL the running server printed at boot, as `start.ps1` left it; undefined when absent. */
function bootUrl() {
  const home = process.env.DSH_HOME ?? join(homedir(), '.npm', 'dsh')
  try {
    const text = readFileSync(join(home, 'web-url.txt'), 'utf8').trim()
    return text === '' ? undefined : text
  } catch {
    return undefined
  }
}

/** Copies a live history database beside its -wal file, reads the newest token URL, deletes the copy. */
function newestTokenFromHistory() {
  for (const history of histories()) {
    const copy = mkdtempSync(join(tmpdir(), 'dsh-phone-'))
    try {
      copyFileSync(history, join(copy, 'History'))
      for (const suffix of ['-wal', '-shm']) {
        if (existsSync(history + suffix)) copyFileSync(history + suffix, join(copy, `History${suffix}`))
      }
      const db = new DatabaseSync(join(copy, 'History'), { readOnly: true })
      try {
        const row = db
          .prepare('SELECT url FROM urls WHERE url LIKE ? ORDER BY last_visit_time DESC LIMIT 1')
          .get(`%:${port}/?token=%`)
        if (typeof row?.url === 'string' && row.url !== '') return row.url
      } finally {
        db.close()
      }
    } catch {
      // a locked or foreign database is skipped: the other browser, or --url, still works
    } finally {
      rmSync(copy, { recursive: true, force: true })
    }
  }
  return undefined
}

/** The server answers 303 to a token URL whose process token is current, and 401 to a stale one. */
async function tokenIsCurrent(url) {
  try {
    return (await fetch(url, { redirect: 'manual' })).status === 303
  } catch {
    return false
  }
}

const mask = (url) => url.replace(/token=[^&]+/, 'token=…')

/** Runs adb and returns its combined output; a refused command is reported by the caller. */
function run(bin, args) {
  try {
    return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    return `${error?.stdout ?? ''}${error?.stderr ?? ''}`
  }
}

/** Finds the port Android's wireless debugging publishes over mDNS: `adb connect` needs it fresh. */
function discoverWireless(bin) {
  const listing = run(bin, ['mdns', 'services'])
  const target = listing
    .split('\n')
    .filter((line) => line.includes('_adb-tls-connect._tcp'))
    .map((line) => line.trim().split(/\s+/).pop())
    .find((value) => value !== undefined && /^\S+:\d+$/.test(value))
  if (target === undefined) {
    fail(8, 'discover_failed: no wireless adb service on the network; turn Wireless debugging on the phone and keep both devices on one network')
  }
  return target
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

const bin = adb()

// Wireless transport: `adb pair` once (a code on the phone, no cable), then `adb connect`; the reverse
// tunnel and everything after it are identical to the USB path — only the link changes.
const pairTarget = flag('--pair')
if (pairTarget !== undefined) {
  const code = argv[argv.indexOf('--pair') + 2]
  if (code === undefined || code.startsWith('--')) fail(7, 'pair_needs_code: use --pair <host:port> <code>')
  const paired = run(bin, ['pair', pairTarget, code])
  if (!/Successfully paired/i.test(paired)) {
    fail(7, `pair_failed: ${pairTarget} did not pair; the code expires in a minute — read a fresh one from Wireless debugging on the phone`)
  }
}
const connectTarget = flag('--connect') ?? (argv.includes('--discover') ? discoverWireless(bin) : undefined)
if (connectTarget !== undefined) {
  const connected = run(bin, ['connect', connectTarget])
  if (!/connected to|already connected/i.test(connected)) {
    fail(8, `connect_failed: ${connectTarget} — is Wireless debugging on and the phone on the same network?`)
  }
}

let found = devices(bin)
for (let attempt = 0; attempt < 10 && connectTarget !== undefined && !found.some((phone) => phone.serial === connectTarget && phone.state === 'device'); attempt += 1) {
  sleep(300)
  found = devices(bin)
}
const serial = flag('--serial') ?? connectTarget
const usable = found.filter((phone) => phone.state === 'device' && (serial === undefined || phone.serial === serial))
if (usable.length === 0) {
  const seen = found.length === 0 ? 'no phone on USB and none over the network' : found.map((phone) => `${phone.serial} ${phone.state}`).join(', ')
  fail(3, `device_not_ready: ${seen}; unlock the phone and allow debugging, then run this again`)
}
if (usable.length > 1) fail(3, `device_ambiguous: ${usable.map((phone) => phone.serial).join(', ')}; pass --serial <id>`)
const phone = usable[0]

const pair = `tcp:${port}`
for (const row of execFileSync(bin, ['reverse', '--list'], { encoding: 'utf8' }).split('\n')) {
  if (row.trim().endsWith(`${pair} ${pair}`)) execFileSync(bin, ['reverse', '--remove', pair])
}
execFileSync(bin, ['reverse', pair, pair], { stdio: 'ignore' })
const tunnel = execFileSync(bin, ['reverse', '--list'], { encoding: 'utf8' })
  .split('\n')
  .filter((row) => row.trim().endsWith(`${pair} ${pair}`))
if (tunnel.length !== 1) fail(5, `reverse_failed: expected one ${pair} row, got ${tunnel.length}`)

// `--remote` names the address the phone reaches the panel at (a Tailscale name served by `tailscale
// serve`). The token is a property of the server, so it is verified here against the loopback URL and
// only then rewritten for the phone: this machine may not resolve its own tailnet name, the phone does.
const remote = flag('--remote')
const toRemote = (value) => {
  if (remote === undefined) return value
  const parsed = new URL(value)
  return `https://${remote}/${parsed.search}`
}

const candidates = [flag('--url'), bootUrl(), newestTokenFromHistory()].filter((value) => value !== undefined)
if (candidates.length === 0) {
  fail(4, 'url_not_found: no token URL in $DSH_HOME/web-url.txt or the browser history; pass --url with the `dsh web: …` line from the server console')
}
let url
for (const candidate of candidates) {
  if (await tokenIsCurrent(candidate)) {
    url = candidate
    break
  }
}
if (url === undefined) {
  fail(4, `token_stale: none of ${candidates.length} known URL(s) is the running server's token; put the current \`dsh web: …\` line into $DSH_HOME/web-url.txt, or pass --url`)
}
const phoneUrl = toRemote(url)

// `execFileSync` puts the whole command line — the token included — into the Error it throws, so the
// failure is caught here and replaced: this script's output can end up in a published task record.
try {
  execFileSync(bin, ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', phoneUrl], { stdio: 'ignore' })
} catch {
  fail(6, `am_start_failed: the browser intent for ${mask(phoneUrl)} was refused by ${phone.serial}; open the panel there by hand and use the URL from the file`)
}
process.stdout.write(`phone ${phone.serial}${phone.model === undefined ? '' : ` (${phone.model})`}: ${pair} forwarded, panel opened with ${mask(phoneUrl)}\n`)
process.stdout.write('if the browser shows the login text instead of the panel, the SameSite=Lax patch is not in this boot: `node scripts/harness-cookie-samesite.mjs --check` says whether it is installed, and the server picks it up on its next start\n')
