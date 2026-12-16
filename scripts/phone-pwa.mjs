#!/usr/bin/env node
/**
 * PURPOSE
 *   Make the running harness installable on a phone. The shipped frontend carries a web app manifest
 *   (`display: standalone`, icons 192/512/maskable) but no service worker, and a browser offers the
 *   install that opens a home-screen icon without browser chrome only to a page whose worker answers
 *   a navigation. This script writes a pass-through worker into the installed frontend and registers
 *   it from `index.html`. The worker caches nothing: a stale panel would be worse than a slow one.
 *   THE PATCH BELONGS TO THE INSTALLED HARNESS, NOT TO THE KIT. It lives in the frontend package's
 *   `dist`, so installing another harness version replaces it; `--check` reports whether it is still
 *   there, `--apply` is idempotent, and `--remove` takes it back out.
 * INPUTS
 *   --dist <path>   the frontend dist to patch (default: the installed dsh web frontend, searched
 *   under %APPDATA%\\npm and $DSH_HOME; $DSH_FRONTEND_DIST overrides both)
 *   --apply | --check | --remove   what to do (default: --check)
 * OUTPUTS
 *   One line per step, then exit 0 when the requested state holds and 1 when it does not (a `--check`
 *   that finds no worker, or an `--apply` that could not write). A named failure on stderr when the
 *   dist cannot be found or its `index.html` carries no `</body>`.
 * KEYWORDS
 *   phone, PWA, service worker, manifest, install
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Several installed frontends (a profile copy and the global package): the first that exists
 *   wins, and `--dist` names one explicitly.
 *   - `index.html` without `</body>`: refused by name rather than guessed at, because a registration
 *   injected into the wrong place may never run.
 *   - A worker written earlier and a registration removed later: `--check` reports the pair, not
 *   half of it.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MARKER = 'dsh-kit-phone-pwa'
const WORKER = `/* ${MARKER}: a pass-through worker. It exists to make the panel installable, so it
 * answers every request with the network and caches nothing: the harness is a live session, and a
 * cached copy would show a panel whose server is gone. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => event.respondWith(fetch(event.request)))
`
const REGISTRATION = `<script>/* ${MARKER} */ if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')</script>`

const argv = process.argv.slice(2)
const flag = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : undefined
}
const action = argv.includes('--apply') ? 'apply' : argv.includes('--remove') ? 'remove' : 'check'

/** The frontend dist: an explicit path, then the global package, then the profile copy. */
function distDir() {
  const home = process.env.DSH_HOME ?? join(homedir(), '.npm', 'dsh')
  const candidates = [
    process.env.DSH_FRONTEND_DIST,
    process.env.APPDATA && join(process.env.APPDATA, 'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-frontend', 'dist'),
    join(home, 'profiles', 'web', 'node_modules', '@deepseek-ai', 'dsh-web-frontend', 'dist'),
    join(home, 'profiles', 'web', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-frontend', 'dist'),
  ].filter((path) => path !== undefined && existsSync(join(path, 'index.html')))
  if (candidates.length === 0) {
    process.stderr.write('frontend_not_found: no dsh web frontend dist; pass --dist <path>\n')
    process.exit(1)
  }
  return candidates[0]
}

const dist = distDir()
const index = join(dist, 'index.html')
const workerFile = join(dist, 'sw.js')
const html = readFileSync(index, 'utf8')
const registered = html.includes(MARKER)
const workerPresent = existsSync(workerFile)

if (action === 'check') {
  process.stdout.write(`frontend ${dist}\nworker ${workerPresent ? 'present' : 'absent'}, registration ${registered ? 'present' : 'absent'}\n`)
  process.exit(workerPresent && registered ? 0 : 1)
}

if (action === 'remove') {
  if (workerPresent) rmSync(workerFile, { force: true })
  if (registered) writeFileSync(index, html.replace(REGISTRATION, ''))
  process.stdout.write(`removed from ${dist}\n`)
  process.exit(0)
}

if (!html.includes('</body>')) {
  process.stderr.write(`no_body: ${index} has no </body> to inject the registration before\n`)
  process.exit(1)
}
writeFileSync(workerFile, WORKER)
if (!registered) writeFileSync(index, html.replace('</body>', `  ${REGISTRATION}\n  </body>`))
process.stdout.write(`worker ${workerPresent ? 'updated' : 'written'} at ${workerFile}\n`)
process.stdout.write(`registration ${registered ? 'already present' : 'added'} in ${index}\n`)
process.stdout.write('reload the panel on the phone, then use the browser menu: Install app / Установить приложение\n')
