/**
 * PURPOSE
 *   Installation backups, restore, kit state record and kit-side script inspections.
 * INPUTS
 *   Harness home, profile name, backup stamp and the kit root.
 * OUTPUTS
 *   Backup stamp, restore result, state record and inspection results.
 * KEYWORDS
 *   kit-update, backup, restore, state record, inspection
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { hashFile, profileFingerprint } from './core.mjs'
import { installedPluginVersions, readJson } from './inventory.mjs'

// ── backup and restore ─────────────────────────────────────────────────────
// The layer a convergence overwrites is the only copy of what the machine was running.
// `--apply` copies the two files it cannot reconstruct for a human - the profile patch and the
// MCP server list - into <home>/.dsh-kit-backups/<stamp>/ BEFORE it writes. The state file is a
// record of what was applied, not a snapshot of what was there, so it cannot serve as one.
// `--restore <stamp>` copies them back. Neither touches sessions, storages or credentials:
// this is rollback of the INSTALLATION, never of data.

const BACKUP_DIR = '.dsh-kit-backups'

/** Files a convergence overwrites and a human may need back, relative to the harness home. */
function backupTargets(profile) {
  return [join('profiles', profile, 'cordis.patch.yml'), 'mcp-servers.json']
}

/** Local-time `YYYYMMDD-HHMMSS`, safe in a path on every platform (no colons). */
function backupStamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

/** One free stamp: two applies inside the same second must not share a directory. */
function freshBackupStamp(home) {
  const base = backupStamp()
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const stamp = attempt === 0 ? base : `${base}-${attempt + 1}`
    if (!existsSync(join(home, BACKUP_DIR, stamp))) return stamp
  }
  throw new Error(`cannot allocate a backup stamp under ${join(home, BACKUP_DIR)}`)
}

/**
 * Copy the backup targets into a stamped directory and write its manifest.
 * Returns null when there is nothing to copy, so a first-ever apply says so instead of
 * printing an empty backup as if it protected something.
 */
function createBackup({ home, profile }) {
  const present = backupTargets(profile).filter((relative) => existsSync(join(home, relative)))
  if (present.length === 0) return null
  const stamp = freshBackupStamp(home)
  const dir = join(home, BACKUP_DIR, stamp)
  const files = []
  for (const relative of present) {
    const source = join(home, relative)
    const destination = join(dir, relative)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(source, destination)
    files.push({ path: relative.split('\\').join('/'), sha256: hashFile(source) })
  }
  const manifest = { stamp, createdAt: new Date().toISOString(), home, profile, files }
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  return { stamp, dir, files: files.map((file) => file.path) }
}

/** Stamps available under <home>/.dsh-kit-backups, newest last. */
function backupStamps(home) {
  try {
    return readdirSync(join(home, BACKUP_DIR))
      .filter((name) => existsSync(join(home, BACKUP_DIR, name, 'manifest.json')))
      .sort()
  } catch {
    return []
  }
}

/**
 * Put the files of one backup back into <home>. Refuses a stamp that is not a single path
 * segment and a manifest entry that escapes the home: a restored file is written over a
 * live profile, so a crafted manifest must not become a write primitive.
 */
function restoreBackup({ home, stamp }) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(stamp) || stamp.includes('..')) {
    throw new Error(`--restore needs one backup stamp (letters, digits, dot, dash, underscore); got "${stamp}"`)
  }
  const dir = join(home, BACKUP_DIR, stamp)
  const manifest = readJson(join(dir, 'manifest.json'))
  if (!manifest) {
    const available = backupStamps(home)
    throw new Error(
      `no backup "${stamp}" under ${join(home, BACKUP_DIR)}` +
        (available.length ? `; available: ${available.join(', ')}` : '; no backup has been taken on this machine yet'),
    )
  }
  const restored = []
  for (const file of manifest.files ?? []) {
    const relative = String(file.path ?? '')
    const parts = relative.split(/[\\/]/)
    if (relative === '' || relative.startsWith('/') || parts.includes('..') || /^[A-Za-z]:/.test(relative)) {
      throw new Error(`backup ${stamp} lists a path outside the harness home: "${relative}"`)
    }
    if (!backupTargets(manifest.profile).map((target) => target.split('\\').join('/')).includes(relative)) {
      throw new Error(`backup ${stamp} lists "${relative}", which this kit does not restore`)
    }
    const source = join(dir, relative)
    if (!existsSync(source)) throw new Error(`backup ${stamp} is incomplete: ${relative} is missing from ${dir}`)
    const destination = join(home, relative)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(source, destination)
    const hash = hashFile(destination)
    restored.push({ path: relative, sha256: hash, matchesBackup: hash === file.sha256 })
  }
  return { stamp, dir, restored }
}

// ── state ──────────────────────────────────────────────────────────────────

/** Where the machine records what it last converged to. */
function statePath(home) {
  return join(home, '.dsh-kit-state.json')
}

/**
 * Ask the Hindsight subagent-tool patch script where the installed plugin stands.
 *
 * PURPOSE
 *   Convergence, not a manual step. `@vectorize-io/hindsight-coding-agents` hands its
 *   `hindsight_*` tool bodies the same subagent-excluding resolver its lifecycle hooks
 *   use, so a delegated child that calls one gets "Hindsight memory is disabled for this
 *   workspace." even with a live bank. No released version fixes it and no config key
 *   separates the tool path from the hook path, so the kit ships a one-line patch
 *   (scripts/hindsight-subagent-tools.mjs) and re-applies it after every reinstall.
 * INPUTS
 *   kit - kit root; the patch script lives in <kit>/scripts.
 * OUTPUTS
 *   The patch script's JSON report, or { state: 'script-missing' | 'error' }.
 *   'unpatched' is a decision for the caller to act on, never a failure.
 * KEYWORDS
 *   hindsight, subagent, patch, idempotent, convergence
 *
 * Exit 3 is the script's "unpatched" answer, so this cannot go through `run()`: that
 * helper turns every non-zero exit into null and would report a patchable machine as
 * one the kit could not read.
 */
function inspectHindsightTools(kit, mode = '--check') {
  const script = join(kit, 'scripts', 'hindsight-subagent-tools.mjs')
  if (!existsSync(script)) return { state: 'script-missing', script }
  const result = spawnSync(process.execPath, [script, mode, '--json'], { cwd: kit, encoding: 'utf8' })
  try {
    return JSON.parse((result.stdout ?? '').trim())
  } catch {
    const detail = (result.stderr || result.stdout || '').trim().split('\n').filter(Boolean).slice(-1)[0]
    return { state: 'error', detail: detail ?? 'no output' }
  }
}

/**
 * Ask the harness identity guard where the installed harness stands.
 *
 * PURPOSE
 *   Convergence, not a manual step. `snapshotAppend()` in the pinned harness stores whatever
 *   message a producer passes, and `adoptSessionEvent()` validates identities only when the
 *   session is loaded — so one plugin that injects a message without an `id` makes every session
 *   it touched refuse to open, and the cost is the session. The kit patches both functions
 *   (scripts/harness-identity-guard.mjs); an `npm install` of the harness would restore the
 *   defect, so the patch is re-applied on every boot.
 * INPUTS
 *   kit - kit root; the patch script lives in <kit>/scripts.
 * OUTPUTS
 *   The patch script's JSON report, or { state: 'script-missing' | 'error' }.
 *   'unpatched' is a decision for the caller to act on, never a failure.
 * KEYWORDS
 *   harness, session, identity, patch, idempotent, convergence
 *
 * Exit 3 is the script's "unpatched" answer, so this cannot go through `run()`: that helper
 * turns every non-zero exit into null and would report a patchable harness as unreadable.
 */
function inspectIdentityGuard(kit, mode = '--check') {
  const script = join(kit, 'scripts', 'harness-identity-guard.mjs')
  if (!existsSync(script)) return { state: 'script-missing', script }
  const result = spawnSync(process.execPath, [script, mode, '--json'], { cwd: kit, encoding: 'utf8' })
  try {
    return JSON.parse((result.stdout ?? '').trim())
  } catch {
    const detail = (result.stderr || result.stdout || '').trim().split('\n').filter(Boolean).slice(-1)[0]
    return { state: 'error', detail: detail ?? 'no output' }
  }
}

/** Ask the web-token patch where the installed web app stands. */
function inspectWebToken(kit, mode = '--check') {
  const script = join(kit, 'scripts', 'harness-web-token.mjs')
  if (!existsSync(script)) return { state: 'script-missing', script }
  const result = spawnSync(process.execPath, [script, mode, '--json'], { cwd: kit, encoding: 'utf8' })
  try {
    return JSON.parse((result.stdout ?? '').trim())
  } catch {
    const detail = (result.stderr || result.stdout || '').trim().split('\n').filter(Boolean).slice(-1)[0]
    return { state: 'error', detail: detail ?? 'no output' }
  }
}

/** Ask the deepseek-flash compaction patch where the four harness presets stand. */
function inspectCompactionFlash(kit, arguments_ = ['--check']) {
  const script = join(kit, 'scripts', 'harness-compaction-flash.mjs')
  if (!existsSync(script)) return { state: 'script-missing', script }
  const result = spawnSync(process.execPath, [script, ...arguments_, '--json'], { cwd: kit, encoding: 'utf8' })
  try {
    return JSON.parse((result.stdout ?? '').trim())
  } catch {
    const detail = (result.stderr || result.stdout || '').trim().split('\n').filter(Boolean).slice(-1)[0]
    return { state: 'error', detail: detail ?? 'no output' }
  }
}

/** Build the state record written after a successful apply. */
export function buildState({ items, kit, repo, harness, home, profile }) {
  return {
    unit: 'dsh-kit-state',
    version: 1,
    appliedAt: new Date().toISOString(),
    kit,
    // The project root the launcher and the state core resolve when the server starts outside
    // the project directory (ARCH-LOCATION-1 source 3).
    projectRoot: kit,
    appliedHead: repo?.head ?? null,
    profile: Object.fromEntries(items.profile.filter((i) => i.hash).map((i) => [i.id, i.hash])),
    rules: Object.fromEntries(items.rules.filter((i) => i.hash).map((i) => [i.id, i.hash])),
    plugins: Object.fromEntries(items.plugins.map((p) => [p.id, p.hash])),
    // THE COMPARABLE SIDE OF ARCH-DRIFT-1, next to the kit-vs-state hashes above. The
    // fingerprint is of the installed destination files the launch actually loads; the
    // versions are those of the packages installed in the profile. Both are additive fields:
    // an older reader ignores them, and their absence means "not measured", never "equal".
    ...(home === undefined || profile === undefined ? {} : {
      profileHash: profileFingerprint(home, profile),
      pluginVersions: installedPluginVersions(home, profile),
    }),
    harness,
  }
}

// ── main ───────────────────────────────────────────────────────────────────

/** Entry point: inventory, decide, optionally converge, always report. */

export { createBackup, restoreBackup, statePath, inspectHindsightTools, inspectIdentityGuard, inspectWebToken, inspectCompactionFlash }
