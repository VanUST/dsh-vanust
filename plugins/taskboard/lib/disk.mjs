import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { dirname, join } from 'node:path'
import { exportText } from './store.mjs'
import { BOARD_VERSION, now } from './model.mjs'
import { writeRowsNow } from './maintenance.mjs'

import { storeFor } from './store.mjs'
export function readBoard(path) {
  let parsed
  try {
    // THE JOURNAL, NOT THE EXPORT, IS THE STATE. Reading the small export because it happens to be
    // fresh made a lagging export resurrect a row that the journal had already changed (observed:
    // a close after a rollback would write the old title back). The export is checked against the
    // journal by the close (exportState), never trusted in its place.
    parsed = storeFor(path).load().board
  } catch (error) {
    throw new Error(`taskboard: ${path} is not readable: ${error.message}`)
  }
  if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
    throw new Error(`taskboard: ${path} has no tasks array`)
  }
  if (parsed.version !== BOARD_VERSION) {
    throw new Error(`taskboard: ${path} has version ${JSON.stringify(parsed.version)}; this plugin writes version ${BOARD_VERSION}`)
  }
  if (!Array.isArray(parsed.tasks)) throw new Error(`taskboard: ${path} has no tasks array`)
  const malformed = parsed.tasks.filter((task) => task === null || typeof task !== 'object' || typeof task.id !== 'string')
  if (malformed.length > 0) throw new Error(`taskboard: ${path} has ${malformed.length} malformed task record(s); refusing to drop them`)
  const agents = Array.isArray(parsed.agents)
    ? parsed.agents.filter((agent) => agent !== null && typeof agent === 'object' && typeof agent.role === 'string' && typeof agent.sessionId === 'string')
    : []
  return {
    version: BOARD_VERSION,
    revision: Number.isSafeInteger(parsed.revision) ? parsed.revision : 0,
    tasks: parsed.tasks,
    agents,
  }
}

/** How long a writer waits for another process's lock before it refuses by name. */
export const LOCK_WAIT_MS = 10000
/** A lock older than this was left by a process that died holding it; it is taken over. */
export const LOCK_STALE_MS = 30000
/** The pause between two lock attempts. Short: a board write is milliseconds, not seconds. */
export const LOCK_POLL_MS = 10
/** The owner record inside the lock directory: who holds it, on which host, since when. */
export const LOCK_OWNER_FILE = 'owner.json'
/** A lock directory without an owner record may be a creator killed mid-creation; this grace is far below any wait. */
export const LOCK_OWNER_GRACE_MS = 500

/** The owner record of a lock, or null when it is absent or unreadable. */
export function lockOwnerOf(lock) {
  try {
    const owner = JSON.parse(readFileSync(join(lock, LOCK_OWNER_FILE), 'utf8'))
    return owner !== null && typeof owner === 'object' && !Array.isArray(owner) ? owner : null
  } catch {
    return null
  }
}

/** Whether a pid on THIS host still exists: 'alive', 'dead', or 'unknown' when it cannot be told. */
export function pidState(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return 'unknown'
  try {
    process.kill(pid, 0)
    return 'alive'
  } catch (error) {
    // EPERM means the process exists but belongs to another user; that is still alive.
    return error?.code === 'EPERM' ? 'alive' : 'dead'
  }
}

/** Sleep without a timer: every ledger operation is synchronous by design. */
export function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * Run `operation` while holding the cross-process lock of one ledger file.
 *
 * WHY A DIRECTORY. `mkdir` is atomic and fails with EEXIST on every filesystem this kit
 * runs on, which is the O_EXCL primitive Node does not expose for files; a second process
 * WAITS (see LOCK_POLL_MS) instead of writing a board it read before the first process wrote
 * its rows - that lost update is why two servers on one workspace dropped tasks.
 *
 * THE OWNER IS RECORDED INSIDE THE LOCK. A directory alone cannot tell a slow writer from a
 * dead one: the holder writes `{pid, host, at}` to `<lock>/owner.json`. A waiter that can prove
 * the owner is gone (same host, pid no longer exists) takes the lock over AT ONCE instead of
 * waiting out `staleMs`; the age stays as the fallback for an ownerless lock (an older version,
 * a creator killed between mkdir and the owner write) and for a host whose pids cannot be asked.
 *
 * @param path - Absolute ledger path; the lock lives next to it as `<path>.lock`.
 * @param operation - Synchronous work.
 * @param options - `{waitMs, staleMs}` overrides, for tests and constrained filesystems.
 * @returns Whatever `operation` returns.
 */
export function withBoardLock(path, operation, options = {}) {
  const waitMs = Number.isSafeInteger(options.waitMs) && options.waitMs >= 0 ? options.waitMs : LOCK_WAIT_MS
  const staleMs = Number.isSafeInteger(options.staleMs) && options.staleMs > 0 ? options.staleMs : LOCK_STALE_MS
  const lock = `${path}.lock`
  mkdirSync(dirname(path), { recursive: true })
  const started = Date.now()
  let held = false
  while (!held) {
    try {
      mkdirSync(lock)
    } catch (error) {
      // WINDOWS: mkdir can fail with EPERM instead of EEXIST when the other writer is creating or
      // removing the same directory at that instant (measured: a parallel suite run died with
      // "EPERM ... taskboard.json.lock"). It is the SAME contention EEXIST describes, so it is
      // treated as contention - wait and retry - instead of failing the writer.
      if (error?.code !== 'EEXIST' && error?.code !== 'EPERM' && error?.code !== 'EACCES') throw error
      let age = 0
      try {
        age = Date.now() - statSync(lock).mtimeMs
      } catch {
        continue
      }
      const owner = lockOwnerOf(lock)
      const ownerState = owner === null ? 'unknown' : (owner.host === hostname() ? pidState(owner.pid) : 'unknown')
      const deadOwner = ownerState === 'dead'
      const ownerless = owner === null && age > LOCK_OWNER_GRACE_MS
      if (deadOwner || ownerless || age > staleMs) {
        // Take over only the lock that was just judged: a new owner may have replaced it
        // between the read and the removal.
        if (deadOwner) {
          const confirm = lockOwnerOf(lock)
          if (confirm === null || confirm.pid !== owner.pid || confirm.host !== owner.host || pidState(confirm.pid) !== 'dead') continue
        }
        try {
          rmSync(lock, { recursive: true, force: true })
        } catch {
          // Somebody else took it over first; the next attempt sees their lock.
        }
        continue
      }
      if (Date.now() - started >= waitMs) {
        throw new Error(`taskboard: timed out after ${waitMs} ms waiting for the lock ${lock}; another process is writing this board`)
      }
      sleepSync(LOCK_POLL_MS)
      continue
    }
    // The directory exists but is not a lock until its owner is named. A failed owner write
    // removes it again instead of leaving a directory nobody can attribute.
    try {
      writeFileSync(join(lock, LOCK_OWNER_FILE), JSON.stringify({ pid: process.pid, host: hostname(), at: new Date().toISOString() }), 'utf8')
    } catch (error) {
      try {
        rmSync(lock, { recursive: true, force: true })
      } catch {
        // Nothing else to release.
      }
      throw error
    }
    held = true
  }
  try {
    return operation()
  } finally {
    try {
      rmSync(lock, { recursive: true, force: true })
    } catch {
      // The operation may have removed it (a stale-takeover race); nothing to release.
    }
  }
}

/**
 * Write a board atomically under the file lock: the public single-write entry.
 *
 * @param path - Absolute ledger path.
 * @param board - Complete board.
 * @param options - `{waitMs, staleMs}` lock overrides.
 */
export function writeBoard(path, board, options = {}) {
  withBoardLock(path, () => {
    const store = storeFor(path)
    let known = []
    try {
      known = (store.load().board.tasks ?? []).map((task) => task?.id)
    } catch {
      known = []
    }
    const rows = Array.isArray(board?.tasks) ? board.tasks : []
    const ids = new Set(rows.map((task) => task?.id))
    const genesis = !existsSync(store.paths.events) || statSync(store.paths.events).size === 0
    // THE RECORD GOES IN BEFORE THE DERIVED EXPORT. Publishing the export first meant a refused
    // append left an export that ran ahead of the journal, and every later close refused a board
    // that was never written. A failed export write after a written record is only a lagging
    // projection, which the close accepts.
    store.append({
      at: now(),
      op: genesis ? 'genesis' : 'board',
      revision: Number.isSafeInteger(board?.revision) ? board.revision : 0,
      version: Number.isSafeInteger(board?.version) ? board.version : BOARD_VERSION,
      rows,
      removed: known.filter((id) => !ids.has(id)),
      agents: Array.isArray(board?.agents) ? board.agents : [],
    })
    store.writeExport(board)
    store.writeSnapshot(board)
    store.adopt({ version: BOARD_VERSION, revision: Number.isSafeInteger(board?.revision) ? board.revision : 0, tasks: rows, agents: Array.isArray(board?.agents) ? board.agents : [] })
    try {
      writeRowsNow(path, board)
    } catch (error) {
      logger?.warn?.(`taskboard: could not write the panel projection beside ${path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }, options)
}

/**
 * What the derived export says about the confirmed board, without trusting it in the journal's
 * place. 'missing' and 'lagging' are harmless (the export is derived); 'ahead' means a recorded
 * change is missing from the journal, and 'differs' means the export holds a different row at the
 * confirmed revision - both are refused by the close instead of being confirmed again.
 */
export function exportState(path, board) {
  if (!existsSync(path)) return { kind: 'missing', revision: null }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return { kind: 'unreadable', revision: null }
  }
  if (parsed === null || typeof parsed !== 'object') return { kind: 'unreadable', revision: null }
  const revision = Number.isSafeInteger(parsed.revision) ? parsed.revision : 0
  if (revision > board.revision) return { kind: 'ahead', revision }
  if (revision < board.revision) return { kind: 'lagging', revision }
  return { kind: exportText(parsed) === exportText(board) ? 'ok' : 'differs', revision }
}

/**
 * The close's journal gate for ONE row: a damaged record, a broken chain, an export ahead of the
 * journal or different at the same revision, or a row that changed after its last record all
 * refuse. `frameOwnsRow` is true when the open batch changed the row: its record is written when
 * the frame closes, so it is accepted on that pending record. Shared with closeMany, which closes
 * rows through closeOne inside one frame and must not skip the gate.
 * @returns The refusal message, or null.
 */
