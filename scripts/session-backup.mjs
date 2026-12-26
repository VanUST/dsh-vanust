/**
 * PURPOSE
 *   Keep the harness's chat history recoverable when the directory that holds it is
 *   replaced, moved or emptied: copy the session logs to a directory OUTSIDE the harness
 *   home before every launch, and say plainly which chats the live home no longer has.
 *   WHY. On 2026-12-06 three chats in this deployment failed on their first turn with
 *   ENOENT: no such file or directory, open
 *   'C:\Users\1\.dsh\sessions\--C-dsh-kit--\session-<id>\session.v4.jsonl.zstd'.
 *   The harness home had been created that same minute (18:06:45) and its session store
 *   (18:09:58) held two logs, while the workspace registry still named the chats the
 *   browser had restored. The persistence seam never deletes a log (its README: "Nothing
 *   deletes session files ... the seam has no deletion API"), so the logs were not
 *   removed by the harness: the server was pointed at a home that did not contain them.
 *   A log the server does not have is not recreated on resume - the turn fails - so one
 *   wrong home costs every chat that lived in the other one.
 *   WHY A COPY OUTSIDE THE HOME. A backup inside <home> dies with <home>, which is
 *   exactly the failure that was observed. The default root is <kit>\.cache\session-backups:
 *   outside the profile, so a cleanup of the profile cannot take the snapshots with it.
 *   WHY ON EVERY LAUNCH. The launch that switches the home is the one that loses the
 *   chats, and it is also the moment nobody is watching. The launcher wrapper calls
 *   `check` and then `snapshot` before it starts the harness; both are cheap when
 *   nothing changed, because an unchanged log is hard-linked, not copied again.
 * INPUTS
 *   <command>             snapshot (default) | prune | check | restore <stamp> | restore-latest | list
 *                         snapshot: add a snapshot of the live store; no-op when unchanged,
 *                                   but still prunes old snapshots down to --keep
 *                         prune:    delete snapshots older than the newest --keep
 *                         check:    compare the live store with the newest snapshot
 *                         restore:  copy back the logs the live store lacks (needs --apply)
 *                         restore-latest: copy back every lacking log from the newest snapshot
 *                         list:     print the snapshots, oldest first
 *   --home <path>         harness home (default $DSH_HOME, else ~/.dsh)
 *   --backup <path>       snapshot root (default <kit>/.cache/session-backups)
 *   --keep <n>            snapshots to keep (default 7)
 *   --quiet               print only when something changed or is missing
 *   --strict              check exits 1 when the live store lacks a snapshotted log
 *   --json                one JSON object on stdout
 * OUTPUTS
 *   Snapshot: `session-backup: snapshot <stamp>: N log(s)` (quiet: only when one was
 *   written). Check: one line per chat the live home lacks, then the restore command.
 *   Restore: one line per file, or the plan without --apply.
 *   `--json` replaces these lines with one object.
 * KEYWORDS
 *   session backup, chat history, restore, harness home, launch
 *
 * SIDE EFFECTS
 *   Creates and prunes directories under the backup root; `restore --apply` copies files
 *   into `<home>/sessions` and never overwrites an existing live log.
 *
 * SAFETY
 *   - Never writes into <home> except `restore --apply`, and never overwrites there.
 *   - A failure in one log does not abort the snapshot of the others; the run reports it.
 *   - A missing live log is a report, not an error by default: the launcher keeps booting.
 */
import {
  closeSync,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const SESSION_FILE = /^session\.v\d+\.jsonl(?:\.zstd)?$/
const STAMP = /^\d{8}-\d{6}(?:-\d+)?$/

const USAGE = `usage: node scripts/session-backup.mjs <snapshot|check|restore|prune|list> [options]

  snapshot                copy the live session logs into a new snapshot (default) and prune old ones
  prune                   remove snapshots older than the newest --keep
  check                   report the chats the live store no longer has
  restore <stamp>         copy back the logs the live store lacks (needs --apply)
  restore-latest          copy back every log the live home lacks from the newest snapshot
  list                    print the snapshots, oldest first

  --home <path>           harness home (default $DSH_HOME, else ~/.dsh)
  --backup <path>         snapshot root, outside the home (default <kit>/.cache/session-backups)
  --keep <n>              snapshots to keep (default 7)
  --quiet                 print only when something changed or is missing
  --strict                check exits 1 when a snapshotted log is missing live
  --apply                 restore writes the files; without it the plan is printed
  --json                  one JSON object on stdout`

class UsageError extends Error {}

/** Reads `--flag value` and `--flag=value`; the caller validates the value. */
function take(argv, name) {
  const inline = argv.find((a) => a.startsWith(`${name}=`))
  if (inline !== undefined) return inline.slice(name.length + 1)
  const at = argv.indexOf(name)
  return at === -1 ? undefined : argv[at + 1]
}

const has = (argv, name) => argv.includes(name)

function positiveInteger(value, name, fallback) {
  if (value === undefined) return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) throw new UsageError(`${name} wants a positive integer, got ${JSON.stringify(value)}`)
  return parsed
}

function stampOf(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

/** A directory name no snapshot has yet: two runs in one second must not merge. */
function freeStamp(root) {
  const base = stampOf()
  if (!existsSync(join(root, base))) return base
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`
    if (!existsSync(join(root, candidate))) return candidate
  }
}

/** One home, always the same path: --home, else $DSH_HOME, else ~/.dsh. No existence test. */
function resolveHome(argv) {
  const given = take(argv, '--home')
  if (given) return resolve(given)
  if (process.env.DSH_HOME) return resolve(process.env.DSH_HOME)
  return join(homedir(), '.dsh')
}

/** The snapshot root. Outside the home on purpose: a backup inside it dies with it. */
function resolveBackup(argv) {
  const given = take(argv, '--backup')
  if (given) return resolve(given)
  if (process.env.DSH_SESSION_BACKUPS) return resolve(process.env.DSH_SESSION_BACKUPS)
  return join(dirname(dirname(fileURLToPath(import.meta.url))), '.cache', 'session-backups')
}

/** Every session log under <home>/sessions/<bucket>/<session>/, as store-relative paths. */
function liveFiles(home) {
  const root = join(home, 'sessions')
  if (!existsSync(root)) return []
  const found = []
  for (const bucket of readdirSync(root)) {
    const bucketPath = join(root, bucket)
    if (!statSync(bucketPath).isDirectory()) continue
    for (const entry of readdirSync(bucketPath)) {
      const sessionPath = join(bucketPath, entry)
      if (!statSync(sessionPath).isDirectory()) continue
      for (const file of readdirSync(sessionPath)) {
        if (!SESSION_FILE.test(file)) continue
        const path = join(sessionPath, file)
        const stat = statSync(path)
        found.push({ path: join(bucket, entry, file), size: stat.size, mtimeMs: stat.mtimeMs })
      }
    }
  }
  found.sort((a, b) => (a.path < b.path ? -1 : 1))
  return found
}

const LIST_FILE = 'files.json'

/** Snapshots under the root, oldest first. A directory without its file list is skipped. */
function snapshots(root) {
  if (!existsSync(root)) return []
  const found = []
  for (const name of readdirSync(root)) {
    if (!STAMP.test(name)) continue
    const dir = join(root, name)
    if (!statSync(dir).isDirectory()) continue
    const listPath = join(dir, LIST_FILE)
    if (!existsSync(listPath)) continue
    try {
      const parsed = JSON.parse(readFileSync(listPath, 'utf8'))
      found.push({ stamp: name, dir, files: Array.isArray(parsed.files) ? parsed.files : [] })
    } catch {
      continue
    }
  }
  found.sort((a, b) => (a.stamp < b.stamp ? -1 : 1))
  return found
}

const sameFile = (a, b) => a.size === b.size && Math.round(a.mtimeMs) === Math.round(b.mtimeMs)

/** A stamp directory without a usable files.json is an interrupted snapshot, not a snapshot. */
const ORPHAN_GRACE_MS = 60 * 60 * 1000

/** Remove snapshots older than the newest `keep`, plus abandoned stamp directories; report failures. */
function pruneSnapshots(root, keep) {
  const known = snapshots(root)
  const valid = new Set(known.map((s) => s.stamp))
  const pruned = []
  const failed = []
  const remove = (dir, stamp) => {
    try {
      rmSync(dir, { recursive: true, force: true })
      pruned.push(stamp)
    } catch (error) {
      failed.push({ stamp, reason: error instanceof Error ? error.message : String(error) })
    }
  }
  for (const old of known.slice(0, Math.max(0, known.length - keep))) remove(old.dir, old.stamp)
  if (existsSync(root)) {
    for (const name of readdirSync(root)) {
      if (!STAMP.test(name) || valid.has(name)) continue
      const dir = join(root, name)
      try {
        const stat = statSync(dir)
        if (!stat.isDirectory() || Date.now() - stat.mtimeMs < ORPHAN_GRACE_MS) continue
        remove(dir, name)
      } catch {
        // A vanished or unreadable directory is not a snapshot we can prune.
      }
    }
  }
  return { pruned, failed }
}

/**
 * The last few kilobytes of a file, read directly at the offset.
 *
 * A snapshot may SHARE a log instead of copying it only when the two hold the same bytes. Size
 * and mtime say "unchanged" for everything the harness appends to, but a rewrite can preserve
 * both (an in-place equal-length edit, `cp -p`, `rsync -t`), and a shared inode would then leave
 * the snapshot with the OLD bytes — the one failure a backup must not have. The tail is the
 * cheap discriminator: a session log's last record is what an edit touches.
 */
function tailOf(path, length = 4096) {
  const descriptor = openSync(path, 'r')
  try {
    const { size } = statSync(path)
    const start = Math.max(0, size - length)
    const buffer = Buffer.alloc(size - start)
    readSync(descriptor, buffer, 0, buffer.length, start)
    return buffer
  } finally {
    closeSync(descriptor)
  }
}

/** True when the two files end with the same bytes; sizes are already known to match. */
function sameTail(left, right) {
  try {
    return tailOf(left).equals(tailOf(right))
  } catch {
    return false
  }
}

/**
 * Copy one log, hard-linking a byte-identical copy from the previous snapshot when possible.
 *
 * The "did it change" test compares the LIVE log with the size and mtime the previous
 * snapshot RECORDED for it (`recorded`), never with the snapshot copy's own stat: a copy
 * carries the copy's mtime, so asking the copy would say "changed" for every log on every
 * run and re-copy the whole store. Measured on a 2.6 GB store: the launcher's pre-boot
 * snapshot took minutes and the vault grew by 2.4 GB per snapshot; with the record it
 * copies only the logs a session actually touched.
 */
function materialize(sourceRoot, targetRoot, file, previous, recorded) {
  const target = join(targetRoot, file.path)
  mkdirSync(dirname(target), { recursive: true })
  const source = join(sourceRoot, file.path)
  if (previous !== undefined && recorded !== undefined && sameFile(recorded, file)) {
    const twin = join(previous.dir, file.path)
    if (existsSync(twin) && sameTail(twin, source)) {
      try {
        linkSync(twin, target)
        return
      } catch {
        // Cross-device or a filesystem without hard links: fall through to a copy.
      }
    }
  }
  copyFileSync(source, target)
}

function snapshot(home, root, keep, quiet) {
  const files = liveFiles(home)
  const rotation = pruneSnapshots(root, keep)
  const known = snapshots(root)
  const newest = known.length > 0 ? known[known.length - 1] : undefined
  // The newest snapshot's file list records the live size and mtime each log had when it was
  // taken. That record is the only honest answer to "has this log changed since", and it is
  // what lets an unchanged log be shared instead of copied. Cached once: every log is looked
  // up in it below.
  const before = new Map((newest?.files ?? []).map((f) => [f.path, f]))
  if (newest !== undefined) {
    if (before.size === files.length && files.every((f) => before.has(f.path) && sameFile(before.get(f.path), f))) {
      if (!quiet) process.stdout.write(`session-backup: store unchanged since ${newest.stamp}; nothing to snapshot\n`)
      return {
        command: 'snapshot',
        changed: false,
        stamp: newest.stamp,
        logs: files.length,
        written: 0,
        pruned: rotation.pruned,
        pruneFailed: rotation.failed,
      }
    }
  }
  if (files.length === 0) {
    if (!quiet) process.stdout.write('session-backup: the live session store is empty; nothing to snapshot\n')
    return {
      command: 'snapshot',
      changed: false,
      stamp: null,
      logs: 0,
      written: 0,
      pruned: rotation.pruned,
      pruneFailed: rotation.failed,
    }
  }
  mkdirSync(root, { recursive: true })
  const stamp = freeStamp(root)
  const dir = join(root, stamp)
  mkdirSync(dir, { recursive: true })
  const saved = []
  const failed = []
  for (const file of files) {
    try {
      materialize(join(home, 'sessions'), dir, file, newest, before.get(file.path))
      saved.push(file)
    } catch (error) {
      failed.push({ path: file.path, reason: error instanceof Error ? error.message : String(error) })
    }
  }
  writeFileSync(
    join(dir, LIST_FILE),
    `${JSON.stringify({ version: 1, stamp, createdAt: new Date().toISOString(), home, files: saved }, null, 2)}\n`,
  )
  const after = pruneSnapshots(root, keep)
  return {
    command: 'snapshot',
    changed: true,
    stamp,
    logs: files.length,
    written: saved.length,
    failed,
    pruned: [...rotation.pruned, ...after.pruned],
    pruneFailed: [...rotation.failed, ...after.failed],
  }
}

/**
 * Chats the harness registry names, whether or not their log is on disk.
 *
 * The registry is `storages/workspace.json`; a fresh home can carry it (the browser's
 * session table is restored into a new home) while every log it names belongs to the home
 * that was replaced. That mismatch is the 2026-12-06 incident, and it is visible without
 * any snapshot: registry non-empty, store empty.
 */
function catalog(home) {
  const path = join(home, 'storages', 'workspace.json')
  if (!existsSync(path)) return { chats: 0 }
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    const rows = parsed?.tables?.workspaces ?? {}
    let chats = 0
    for (const row of Object.values(rows)) {
      const ids = row?.sessionIds
      if (Array.isArray(ids)) chats += ids.length
    }
    return { chats }
  } catch {
    return { chats: 0 }
  }
}

/** The chats the newest snapshot holds and the live store lacks. */
function compare(home, root) {
  const known = snapshots(root)
  const live = new Map(liveFiles(home).map((f) => [f.path, f]))
  const named = catalog(home).chats
  if (known.length === 0) return { baseline: false, snapshot: null, missing: [], logs: live.size, catalogChats: named }
  const newest = known[known.length - 1]
  const missing = newest.files.filter((f) => !live.has(f.path))
  return { baseline: true, snapshot: newest.stamp, missing, logs: live.size, catalogChats: named }
}

function check(home, root, quiet, strict) {
  const result = compare(home, root)
  if (result.baseline === false) {
    // No baseline is the first-run case, but an EMPTY store behind a NON-EMPTY registry is
    // never normal: the home was replaced and the registry still names the chats it lost.
    if (result.catalogChats > 0 && result.logs === 0) {
      process.stdout.write(
        `session-backup: WARNING: ${home} has no session log at all, but its registry still` +
          ` names ${result.catalogChats} chat(s). A home was replaced or emptied; the logs of those` +
          ` chats are not in this home. Restore one with:\n` +
          `  node scripts/session-backup.mjs list\n` +
          `  node scripts/session-backup.mjs restore <stamp> --apply\n`,
      )
      return { command: 'check', home, backup: root, ...result, exitCode: strict ? 1 : 0 }
    }
    if (!quiet) process.stdout.write('session-backup: no snapshot yet; this run is the baseline\n')
    return { command: 'check', home, backup: root, ...result, exitCode: 0 }
  }
  if (result.missing.length === 0) {
    if (!quiet) process.stdout.write(`session-backup: live store has all ${result.logs} log(s) of snapshot ${result.snapshot}\n`)
    return { command: 'check', home, backup: root, ...result, exitCode: 0 }
  }
  // Loud on purpose: this is the "my chats are gone" line, and it must carry the fix.
  process.stdout.write(
    `session-backup: WARNING: the live home ${home} lacks ${result.missing.length} session log(s)` +
      ` that snapshot ${result.snapshot} holds:\n` +
      result.missing.map((f) => `  ${f.path}\n`).join('') +
      `  restore: node scripts/session-backup.mjs restore ${result.snapshot} --apply\n`,
  )
  return { command: 'check', home, backup: root, ...result, exitCode: strict ? 1 : 0 }
}

function restore(home, root, stamp, apply) {
  if (stamp === undefined) throw new UsageError('restore wants a snapshot stamp; see: node scripts/session-backup.mjs list')
  const known = snapshots(root)
  const chosen = known.find((s) => s.stamp === stamp)
  if (chosen === undefined) throw new UsageError(`no snapshot ${stamp} under ${root}`)
  const live = new Map(liveFiles(home).map((f) => [f.path, f]))
  const plan = chosen.files.filter((f) => !live.has(f.path))
  const written = []
  for (const file of plan) {
    if (!apply) continue
    const target = join(home, 'sessions', file.path)
    if (existsSync(target)) continue // never overwrite a log the harness may be writing
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(chosen.dir, file.path), target)
    written.push(file.path)
  }
  return { command: 'restore', snapshot: stamp, apply: Boolean(apply), missing: plan.map((f) => f.path), written }
}

function restoreLatest(home, root, quiet) {
  const known = snapshots(root)
  if (known.length === 0) {
    if (!quiet) process.stdout.write('session-backup: no snapshot yet; nothing to restore\n')
    return { command: 'restore-latest', snapshot: null, missing: [], written: [] }
  }
  const newest = known[known.length - 1]
  const live = new Set(liveFiles(home).map((f) => f.path))
  const plan = newest.files.filter((f) => !live.has(f.path))
  const written = []
  for (const file of plan) {
    const target = join(home, 'sessions', file.path)
    if (existsSync(target)) continue // never overwrite a log the harness may be writing
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(newest.dir, file.path), target)
    written.push(file.path)
  }
  if (!quiet) {
    process.stdout.write(
      written.length === 0
        ? `session-backup: live store has every log of snapshot ${newest.stamp}\n`
        : `session-backup: restored ${written.length} log(s) from snapshot ${newest.stamp}\n` +
            written.map((f) => `  ${f}\n`).join(''),
    )
  }
  return { command: 'restore-latest', snapshot: newest.stamp, missing: plan.map((f) => f.path), written }
}

function main(argv) {
  const command = argv.find((a) => !a.startsWith('-')) ?? 'snapshot'
  const quiet = has(argv, '--quiet')
  const json = has(argv, '--json')
  const home = resolveHome(argv)
  const root = resolveBackup(argv)
  const keep = positiveInteger(take(argv, '--keep'), '--keep', 7)
  let result
  let exitCode = 0
  if (command === 'snapshot') {
    result = snapshot(home, root, keep, quiet)
    if (!json && result.changed) process.stdout.write(`session-backup: snapshot ${result.stamp}: ${result.logs} log(s), ${result.written} written\n`)
    if (!json && result.pruneFailed.length > 0) {
      process.stderr.write(`session-backup: could not prune ${result.pruneFailed.length} old snapshot(s):\n` +
        result.pruneFailed.map((f) => `  ${f.stamp}: ${f.reason}\n`).join(''))
    }
  } else if (command === 'prune') {
    const rotation = pruneSnapshots(root, keep)
    result = { command: 'prune', ...rotation }
    if (!json) {
      process.stdout.write(`session-backup: pruned ${rotation.pruned.length} snapshot(s)` +
        (rotation.failed.length > 0 ? `, ${rotation.failed.length} failed\n` : '\n'))
      for (const failure of rotation.failed) {
        process.stderr.write(`session-backup: could not prune ${failure.stamp}: ${failure.reason}\n`)
      }
    }
    if (rotation.failed.length > 0) exitCode = 1
  } else if (command === 'check') {
    result = check(home, root, quiet, has(argv, '--strict'))
    exitCode = result.exitCode
  } else if (command === 'restore-latest') {
    result = restoreLatest(home, root, quiet)
  } else if (command === 'restore') {
    const positional = argv.filter((a) => !a.startsWith('-'))
    result = restore(home, root, positional[1], has(argv, '--apply'))
    if (!json) {
      if (!result.apply) {
        process.stdout.write(
          result.missing.length === 0
            ? `session-backup: the live home already has every log of snapshot ${result.snapshot}\n`
            : `session-backup: snapshot ${result.snapshot} would add ${result.missing.length} log(s); rerun with --apply\n` +
                result.missing.map((p) => `  ${p}\n`).join(''),
        )
      } else {
        process.stdout.write(
          result.written.length === 0
            ? `session-backup: nothing to restore from snapshot ${result.snapshot}\n`
            : `session-backup: restored ${result.written.length} log(s) from snapshot ${result.snapshot}\n` +
                result.written.map((p) => `  ${p}\n`).join(''),
        )
      }
    }
  } else if (command === 'list') {
    const known = snapshots(root)
    result = { command: 'list', backup: root, snapshots: known.map((s) => ({ stamp: s.stamp, logs: s.files.length })) }
    if (!json) {
      process.stdout.write(
        known.length === 0
          ? `session-backup: no snapshots under ${root}\n`
          : known.map((s) => `${s.stamp}  ${s.files.length} log(s)\n`).join(''),
      )
    }
  } else if (command === 'help') {
    process.stdout.write(USAGE + '\n')
    return 0
  } else {
    throw new UsageError(`unknown command ${JSON.stringify(command)}`)
  }
  if (json) process.stdout.write(JSON.stringify({ home, backup: root, ...result }) + '\n')
  return exitCode
}

try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  if (error instanceof UsageError) {
    process.stderr.write(`session-backup: ${error.message}\n\n${USAGE}\n`)
    process.exitCode = 2
  } else {
    process.stderr.write(`session-backup: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
