/**
 * PURPOSE
 *   A monotonic tools.guard() that refuses destructive calls against the harness home and its session vault.
 * INPUTS
 *   Tool name and arguments from the harness guard; protected roots and session-store locations.
 * OUTPUTS
 *   A denial for destructive tool calls touching protected paths; allowed calls pass unchanged.
 * KEYWORDS
 *   destructive guard, tools guard, harness home, session vault, protected roots
 *
 * WHY
 *   The host can be asked to delete anything the user can. On 2026-12-06 a test ran *   Remove-Item $home -Recurse: $home is the read-only automatic $HOME, so the target *   was the whole user profile, and the harness home (sessions, storages, credentials, *   registry) was destroyed. The harness has no deletion API and never recreates a
 *   missing log, so one wrong command kills every chat of that home.
 *   WHAT IT REFUSES (Windows and POSIX, by argument, not by the caller's OS)
 *   - a shell/code call that deletes or moves something under the harness home
 *   (DSH_HOME or ~/.dsh), its sessions/, storages/, credentials, the snapshot vault
 *   (<kit>/.cache/session-backups or DSH_SESSION_BACKUPS), or an ancestor of them;
 *   - a destructive call whose target is a home marker ($HOME, $home, ~, USERPROFILE,
 *   DSH_HOME, .dsh, session-backups): an unresolved target is never a safe target;
 *   - a run_code cell that uses fs.rm/unlink/rename or a write against those paths;
 *   - write/edit of a file under those paths (overwrites are destructive too);
 *   - git clean with effect flags, because it removes untracked files including the
 *   vault when the vault lives under the kit's .cache.
 *
 * WHAT IT ALLOWS
 *   A destructive call on a literal path elsewhere: a workspace build directory,
 *   node_modules, or the declared test root (the workspace .tmp or the OS temp
 *   directory). The guard is a final monotonic denial: it returns a reason, never an
 *   allow, so a later listener cannot undo it.
 *
 * LIMITS
 *   A path assembled at runtime from data the guard cannot read is outside it; the
 *   handle guard (Windows) and the snapshot watcher (all platforms) remain the last
 *   resort. This is policy, not a sandbox.
 * ACCEPTS: NONE
 * PROOF: none
 */
import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'

const SHELL_TOOLS = new Set(['pwsh', 'bash', 'terminal', 'terminal_exec'])
const CODE_TOOLS = new Set(['run_code'])
const WRITE_TOOLS = new Set(['write', 'edit', 'str_replace_editor', 'create_file'])
const DESTRUCTIVE = /(?:^|[^\w-])(Remove-Item|Remove-ItemProperty|Clear-Content|rm|rmdir|rd|del|erase|Move-Item|mv|move|rename|ren)(?=$|[^\w-])/i
const GIT_CLEAN = /\bgit\s+clean\b/i
const CODE_DESTRUCTIVE = /\b(rmSync|unlinkSync|rmdirSync|removeSync|renameSync)\b|\.(rm|unlink|rmdir)\s*\(|\b(execSync|spawnSync|execFileSync|execFile|spawn|exec)\s*\(/
const CODE_WRITE = /\b(writeFileSync|appendFileSync|copyFileSync|createWriteStream|writeFile)\b/
const HOME_MARKERS = /(?:\$HOME|\$home|\$\{HOME\}|\$env:USERPROFILE|%USERPROFILE%|\$env:DSH_HOME|%DSH_HOME%|\$DSH_HOME|~(?=[\\/]|$)|\.dsh(?![A-Za-z0-9])|session-backups)/i

function realOrResolve(path) {
  try { return realpathSync.native ? realpathSync.native(path) : realpathSync(path) } catch { return resolve(path) }
}

/** The one home the kit and the harness use, plus every copy that must survive. */
export function protectedRoots() {
  const home = process.env.DSH_HOME && isAbsolute(process.env.DSH_HOME)
    ? resolve(process.env.DSH_HOME)
    : join(homedir(), '.dsh')
  const kit = process.env.DSH_KIT_DIR && isAbsolute(process.env.DSH_KIT_DIR) ? resolve(process.env.DSH_KIT_DIR) : process.cwd()
  const roots = [
    home,
    join(homedir(), '.dsh-session-backups'),
    join(kit, '.cache', 'session-backups'),
    join(kit, '.dsh'),
  ]
  if (process.env.DSH_SESSION_BACKUPS && isAbsolute(process.env.DSH_SESSION_BACKUPS)) roots.push(resolve(process.env.DSH_SESSION_BACKUPS))
  return [...new Set(roots.map((root) => root))]
}

const fold = process.platform === 'win32' ? (path) => path.toLowerCase() : (path) => path

/** True when target is the root, inside it, or an ancestor of it. */
export function touchesProtected(target, roots = protectedRoots()) {
  if (typeof target !== 'string' || target === '') return false
  let canonical
  try { canonical = realOrResolve(target) } catch { return false }
  for (const root of roots) {
    const fromRoot = relative(fold(root), fold(canonical))
    const inside = fromRoot === '' || (!fromRoot.startsWith('..') && !isAbsolute(fromRoot))
    const fromTarget = relative(fold(canonical), fold(root))
    const ancestor = fromTarget === '' || (!fromTarget.startsWith('..') && !isAbsolute(fromTarget))
    if (inside || ancestor) return true
  }
  return false
}

function expand(token) {
  let text = String(token).replace(/^[\s"'(]+|[\s"'),;|&]+$/g, '')
  text = text.replace(/\$env:USERPROFILE|%USERPROFILE%/gi, homedir())
  text = text.replace(/\$env:DSH_HOME|%DSH_HOME%|\$DSH_HOME/gi, process.env.DSH_HOME && isAbsolute(process.env.DSH_HOME) ? process.env.DSH_HOME : join(homedir(), '.dsh'))
  text = text.replace(/\$HOME|\$home|\$\{HOME\}/g, homedir())
  text = text.replace(/^~(?=[\\/]|$)/, homedir())
  text = text.replace(/\$env:([A-Za-z_][A-Za-z0-9_]*)|%([A-Za-z_][A-Za-z0-9_]*)%/g, (all, win, posix) => process.env[win ?? posix] ?? all)
  return text
}

function candidates(text) {
  const found = []
  for (const match of String(text).matchAll(/"([^"]*)"|'([^']*)'/g)) found.push(match[1] ?? match[2] ?? '')
  for (const match of String(text).matchAll(/[A-Za-z]:\\[^\s"',;|&]+/g)) found.push(match[0])
  for (const match of String(text).matchAll(/(?:^|[\s=])(\/[^\s"',;|&]+)/g)) found.push(match[1])
  return found.map(expand).filter((value) => value !== '')
}

function commandText(args) {
  if (args === null || typeof args !== 'object') return ''
  for (const key of ['command', 'script', 'code', 'input', 'source', 'cmd']) {
    if (typeof args[key] === 'string') return args[key]
  }
  return ''
}
function writeTarget(args) {
  if (args === null || typeof args !== 'object') return ''
  for (const key of ['file_path', 'filePath', 'path', 'target']) {
    if (typeof args[key] === 'string' && args[key] !== '') return args[key]
  }
  return ''
}
function refusesDestructive(text) {
  if (GIT_CLEAN.test(text) && !/\bgit\s+clean\b[^\n]*(?:\s-n\b|\s--dry-run\b)/.test(text)) return true
  if (!DESTRUCTIVE.test(text)) return false
  if (HOME_MARKERS.test(text)) return true
  for (const candidate of candidates(text)) {
    if (!isAbsolute(candidate)) continue
    if (touchesProtected(candidate)) return true
  }
  return false
}
function refusesCode(text) {
  if (!CODE_DESTRUCTIVE.test(text) && !CODE_WRITE.test(text)) return false
  if (HOME_MARKERS.test(text)) return true
  for (const candidate of candidates(text)) {
    if (isAbsolute(candidate) && touchesProtected(candidate)) return true
  }
  return false
}
const REASON = [
  'Refused by destructive-guard: this call can delete or overwrite the harness home, its sessions/storages/credentials or the session vault.',
  'The home is data, not build output. A lost log is returned with node scripts/session-backup.mjs restore-latest; a test target is a literal path under the workspace .tmp or the OS temp directory, printed and checked before the command runs.',
  'See rules/DEPLOYMENT.md section 8.2.',
].join(' ')
/** Monotonic guard: returns a reason to deny, undefined to leave the call alone. */
export function destructiveToolDenial(exec) {
  const name = typeof exec?.name === 'string' ? exec.name : ''
  const args = exec?.args
  if (SHELL_TOOLS.has(name)) {
    return refusesDestructive(commandText(args)) ? REASON : undefined
  }
  if (CODE_TOOLS.has(name)) {
    return refusesCode(commandText(args)) ? REASON : undefined
  }
  if (WRITE_TOOLS.has(name)) {
    const target = writeTarget(args)
    if (target !== '' && isAbsolute(expand(target)) && touchesProtected(expand(target))) return REASON
  }
  return undefined
}
