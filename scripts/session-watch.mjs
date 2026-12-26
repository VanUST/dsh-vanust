#!/usr/bin/env node
/**
 * PURPOSE
 *   Portable deletion watcher for the session store, holding a handle to block deletion and restoring logs.
 * INPUTS
 *   Session log directory, watch interval and restore source; platform-specific guards.
 * OUTPUTS
 *   A guarded session store and restored logs; exit 1 on failure.
 * KEYWORDS
 *   session watch, deletion, guard, portable, session store
 *
 * WHY
 *   On Windows a process can be stopped from deleting a log by holding a handle
 *   without delete sharing (scripts/session-guard.ps1). POSIX has no such lock:
 *   unlink(2) succeeds against an open file. The portable control is therefore a
 *   copy outside the home (scripts/session-backup.mjs) plus a watcher that puts a
 *   deleted log back within seconds. It never deletes, moves or truncates a log.
 *
 * WHAT IT DOES
 *   Every --interval seconds: read the newest snapshot, copy back every snapshot
 *   log the live home lacks (never overwriting a live file), and every
 *   --snapshot-every seconds run a fresh snapshot through session-backup.mjs.
 *   With --once it performs one pass and exits -- the test path.
 *
 * LIMITS
 *   A restored file is a new inode. A POSIX server that still holds the unlinked
 *   inode keeps writing to the old one until it reopens the path; the restored
 *   copy holds everything up to the last snapshot. After a harness update or a
 *   restart the restored log is the one the server opens, so the chat survives.
 *
 * SAFETY
 *   - Restores only paths listed in a snapshot's files.json, and only when the
 *   relative path has no ".." and is not absolute.
 *   - Never overwrites: an existing live file is left alone even if it is empty.
 *   - Lock file under <kit>/.cache/watch stops a second watcher; a stale pid is
 *   replaced.
 *
 * USAGE
 *   node scripts/session-watch.mjs [--home <path>] [--backup <path>]
 *   [--interval <seconds>] [--snapshot-every <seconds>] [--once] [--quiet]
 */
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const KIT = dirname(dirname(fileURLToPath(import.meta.url)))
const SESSION_FILE = /^session\.v\d+\.jsonl(?:\.zstd)?$/
const STAMP = /^\d{8}-\d{6}(?:-\d+)?$/

function take(argv, name) {
  const inline = argv.find((a) => a.startsWith(name + '='))
  if (inline !== undefined) return inline.slice(name.length + 1)
  const at = argv.indexOf(name)
  return at === -1 ? undefined : argv[at + 1]
}

const has = (argv, name) => argv.includes(name)

function positive(value, name, fallback) {
  if (value === undefined) return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(name + ' wants a non-negative integer, got ' + JSON.stringify(value))
  return parsed
}

function homeOf(argv) {
  const given = take(argv, '--home')
  if (given) return resolve(given)
  if (process.env.DSH_HOME) return resolve(process.env.DSH_HOME)
  return join(homedir(), '.dsh')
}

function backupOf(argv) {
  const given = take(argv, '--backup')
  if (given) return resolve(given)
  if (process.env.DSH_SESSION_BACKUPS) return resolve(process.env.DSH_SESSION_BACKUPS)
  return join(homedir(), '.cache', 'dsh-kit', 'session-backups')
}

/** The newest snapshot that carries a readable files.json, or null. */
function newestSnapshot(root) {
  if (!existsSync(root)) return null
  let names
  try { names = readdirSync(root) } catch { return null }
  const found = []
  for (const name of names) {
    if (!STAMP.test(name)) continue
    const dir = join(root, name)
    const listPath = join(dir, 'files.json')
    if (!existsSync(listPath)) continue
    try {
      const parsed = JSON.parse(readFileSync(listPath, 'utf8'))
      if (Array.isArray(parsed.files)) found.push({ stamp: name, dir, files: parsed.files })
    } catch {
      // A damaged snapshot is skipped; the next one is still usable.
    }
  }
  if (found.length === 0) return null
  found.sort((a, b) => (a.stamp < b.stamp ? -1 : 1))
  return found[found.length - 1]
}

/** A snapshot-relative path is safe only when it cannot leave <home>/sessions. */
function safeRelative(rel) {
  if (typeof rel !== 'string' || rel === '') return false
  if (isAbsolute(rel)) return false
  const parts = rel.split(/[\\/]/)
  if (parts.some((part) => part === '..' || part === '')) return false
  return SESSION_FILE.test(parts[parts.length - 1])
}

function restoreMissing(home, snapshot, quiet) {
  if (snapshot === null) return 0
  let restored = 0
  for (const file of snapshot.files) {
    const rel = file && file.path
    if (!safeRelative(rel)) continue
    const target = join(home, 'sessions', rel)
    if (existsSync(target)) continue
    try {
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(join(snapshot.dir, rel), target)
      restored += 1
      process.stdout.write('session-watch: RESTORED ' + rel + ' from ' + snapshot.stamp + '\n')
    } catch (error) {
      process.stderr.write('session-watch: could not restore ' + rel + ': ' + (error && error.message ? error.message : String(error)) + '\n')
    }
  }
  if (restored > 0 && !quiet) process.stdout.write('session-watch: restored ' + restored + ' log(s)\n')
  return restored
}
/** One exclusive watcher per vault; a stale pid is replaced. */
function lockPath(backup) {
  const tag = createHash('sha256').update(backup).digest('hex').slice(0, 12)
  return join(KIT, '.cache', 'watch', 'session-watch-' + tag + '.lock')
}
function takeLock(backup) {
  const dir = join(KIT, '.cache', 'watch')
  mkdirSync(dir, { recursive: true })
  const file = lockPath(backup)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(file, 'wx')
      writeSync(fd, String(process.pid) + '\n')
      closeSync(fd)
      return file
    } catch {
      let pid = 0
      try { pid = Number(readFileSync(file, 'utf8').trim()) } catch {}
      if (Number.isInteger(pid) && pid > 0) {
        try { process.kill(pid, 0); return null } catch {}
      }
      try { unlinkSync(file) } catch {}
    }
  }
  return null
}
function sleep(ms) {
  const shared = new Int32Array(new SharedArrayBuffer(4))
  Atomics.wait(shared, 0, 0, ms)
}
function main(argv) {
  const home = homeOf(argv)
  const backup = backupOf(argv)
  const interval = Math.max(1, positive(take(argv, '--interval'), '--interval', 2))
  const snapshotEvery = positive(take(argv, '--snapshot-every'), '--snapshot-every', 900)
  const once = has(argv, '--once')
  const quiet = has(argv, '--quiet')
  const lock = takeLock(backup)
  if (lock === null) {
    if (!quiet) process.stdout.write('session-watch: another watcher holds ' + lockPath(backup) + '\n')
    return 0
  }
  process.stdout.write('session-watch: watching ' + home + ' against ' + backup + ' (pid ' + process.pid + ')\n')
  let lastSnapshot = 0
  for (;;) {
    const snapshot = newestSnapshot(backup)
    restoreMissing(home, snapshot, quiet)
    if (snapshotEvery > 0 && Date.now() - lastSnapshot >= snapshotEvery * 1000) {
      const backupScript = join(KIT, 'scripts', 'session-backup.mjs')
      if (existsSync(backupScript)) {
        spawnSync(process.execPath, [backupScript, 'snapshot', '--home', home, '--backup', backup, '--quiet'], { stdio: 'ignore' })
      }
      lastSnapshot = Date.now()
    }
    if (once) break
    sleep(interval * 1000)
  }
  try { unlinkSync(lock) } catch {}
  return 0
}
try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  process.stderr.write('session-watch: ' + (error && error.message ? error.message : String(error)) + '\n')
  process.exitCode = 1
}
