#!/usr/bin/env node
/**
 * PURPOSE
 *   The panel sets its session cookie with `SameSite=Strict`. A browser does not send such a cookie
 *   on a top-level navigation started by another app — an `adb` intent, a home-screen icon, a
 *   bookmark — so the phone opens the panel with a valid session and still reads `401`. This script
 *   patches that one attribute to `SameSite=Lax` in the installed harness: Lax is sent on a
 *   top-level GET navigation, which is exactly the launch that was refused, and is still withheld
 *   from cross-site subresources and cross-site POSTs, so the CSRF posture of a same-origin app is
 *   unchanged.
 *
 *   THE PATCH BELONGS TO THE INSTALLED HARNESS, NOT TO THE KIT. It edits the built module of
 *   `@deepseek-ai/dsh-client-connection`, so installing another harness version replaces it;
 *   `--check` reports whether it is still there, `--apply` is idempotent, and `--remove` reverses it.
 *   The change takes effect at the next boot of `dsh web` — a running server keeps the module it
 *   loaded.
 *
 * INPUTS
 *   --apply | --check | --remove   what to do (default: --check)
 *   --file <path>                  the built module to patch (default: the installed
 *                                  dsh-client-connection/lib/index.js, searched under %APPDATA%\npm
 *                                  and $DSH_HOME)
 *
 * OUTPUTS
 *   One line per step, then exit 0 when the requested state holds and 1 when it does not. A named
 *   failure on stderr — exit 2 — when the module cannot be found, when the attribute appears more
 *   than once, or when the file no longer carries the exact text this script knows how to change:
 *   guessing inside an authentication module is worse than refusing.
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Two installs (global package and a profile copy): the first that exists wins; `--file` names
 *     one explicitly.
 *   - The attribute already Lax: `--apply` is a no-op and `--check` exits 0.
 *   - The attribute is found more than once: refused, because patching a copy leaves the effective
 *     one untouched.
 *   - A future harness writes the attribute differently: refused with the expected text, never
 *     edited blindly.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const STRICT = 'SameSite=Strict'
const LAX = 'SameSite=Lax'

const argv = process.argv.slice(2)
const flag = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : undefined
}
const action = argv.includes('--apply') ? 'apply' : argv.includes('--remove') ? 'remove' : 'check'

function modulePath() {
  const home = process.env.DSH_HOME ?? join(homedir(), '.npm', 'dsh')
  const candidates = [
    flag('--file'),
    process.env.APPDATA && join(process.env.APPDATA, 'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-client-connection', 'lib', 'index.js'),
    join(home, 'profiles', 'web', 'node_modules', '@deepseek-ai', 'dsh-client-connection', 'lib', 'index.js'),
    join(home, 'profiles', 'web', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-client-connection', 'lib', 'index.js'),
  ].filter((path) => path !== undefined && existsSync(path))
  if (candidates.length === 0) {
    process.stderr.write('module_not_found: no dsh-client-connection/lib/index.js; pass --file <path>\n')
    process.exit(2)
  }
  return candidates[0]
}

const file = modulePath()
const source = readFileSync(file, 'utf8')
const strictCount = source.split(STRICT).length - 1
const laxCount = source.split(LAX).length - 1

if (action === 'check') {
  process.stdout.write(`${file}\n${STRICT}: ${strictCount}, ${LAX}: ${laxCount}\n`)
  process.exit(laxCount === 1 && strictCount === 0 ? 0 : 1)
}

if (action === 'remove') {
  if (laxCount !== 1) {
    process.stderr.write(`remove_needs_lax: found ${laxCount} ${LAX} occurrence(s), expected 1\n`)
    process.exit(2)
  }
  writeFileSync(file, source.replace(LAX, STRICT))
  process.stdout.write(`restored ${STRICT} in ${file}\n`)
  process.exit(0)
}

if (strictCount === 0 && laxCount === 1) {
  process.stdout.write(`already ${LAX} in ${file}\n`)
  process.exit(0)
}
if (strictCount !== 1) {
  process.stderr.write(`apply_needs_one_strict: found ${strictCount} ${STRICT} occurrence(s) in ${file}, expected 1\n`)
  process.exit(2)
}
writeFileSync(file, source.replace(STRICT, LAX))
process.stdout.write(`patched ${STRICT} -> ${LAX} in ${file}\n`)
process.stdout.write('takes effect at the next boot of dsh web; a running server keeps the loaded module\n')
