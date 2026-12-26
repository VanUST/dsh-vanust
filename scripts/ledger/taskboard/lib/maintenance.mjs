import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { displayStatus, now, taskId } from './model.mjs'
import { FAILED_STOP_REASONS, STALE_AFTER_MS, normalizeAgentRole } from './shell.mjs'
import { timeline } from './timeline.mjs'

export function reconcileTasks(board, limit = 120, options = {}) {
  const result = { checked: 0, fixed: 0, blocked: 0, review: 0, running: 0, unknown: 0, vanished: 0, ids: [] }
  // THE SECOND WITNESS. A child that died with its process wrote no settle, so the row says
  // `active`; `options.gone` is the runtime proving it holds no such child. Without it, touch
  // nothing the ledger cannot prove.
  const goneProof = typeof options?.gone === 'function' ? options.gone : () => false
  const vanished = (childId) => {
    try {
      return goneProof(childId) === true
    } catch {
      return false
    }
  }
  const stopReasonOf = (entry) => String(entry?.stopReason ?? '').toLowerCase()
  for (const task of Array.isArray(board?.tasks) ? board.tasks : []) {
    if (displayStatus(task?.status) !== 'active') continue
    const linked = Array.isArray(task.childSessionIds) ? task.childSessionIds.filter((id) => typeof id === 'string' && id !== '') : []
    if (linked.length === 0) continue
    result.checked += 1
    const children = Array.isArray(task.children) ? task.children : []
    const known = linked.map((id) => children.find((entry) => entry?.sessionId === id))
    const running = linked.findIndex((childId, index) => known[index] !== undefined && (known[index].status === 'active' || known[index].status === 'paused') && !vanished(childId))
    if (running >= 0) {
      // A genuinely running child is never touched: that is the one claim `active` makes.
      result.running += 1
      continue
    }
    const unproven = linked.findIndex((childId, index) => known[index] === undefined && !vanished(childId))
    if (unproven >= 0) {
      result.unknown += 1
      continue
    }
    const disappeared = linked.filter((childId, index) => vanished(childId) && (known[index] === undefined || known[index].status === 'active' || known[index].status === 'paused'))
    if (disappeared.length > 0) result.vanished += disappeared.length
    // Record what the sweep observed on each child row: a returned message or its absence.
    let recorded = false
    for (const [index, childId] of linked.entries()) {
      let entry = known[index]
      if (entry === undefined) {
        entry = { sessionId: childId, label: task.owner?.label ?? 'child', role: task.owner?.label ?? 'child', status: 'sleeping', startedAt: task.createdAt ?? now(), endedAt: now(), stopReason: null, returnedMessage: false }
        children.push(entry)
        known[index] = entry
        recorded = true
      } else if (entry.status === 'active' || entry.status === 'paused') {
        Object.assign(entry, { status: 'sleeping', endedAt: entry.endedAt ?? now(), stopReason: entry.stopReason ?? null, returnedMessage: false })
        recorded = true
      } else if (typeof entry.returnedMessage !== 'boolean') {
        entry.returnedMessage = false
        recorded = true
      }
    }
    if (recorded) task.children = children
    const failed = known.filter((entry) => entry !== undefined && FAILED_STOP_REASONS.includes(stopReasonOf(entry)))
    const vanishedFailed = linked
      .map((childId, index) => ({ childId, entry: known[index] }))
      .filter(({ childId, entry }) => vanished(childId) && entry?.returnedMessage !== true)
    const completed = linked.every((childId, index) => known[index] !== undefined && stopReasonOf(known[index]) === 'completed' && known[index].returnedMessage === true)
    const next = failed.length > 0 || vanishedFailed.length > 0 ? 'blocked' : completed ? 'review' : 'active'
    if (next === 'active' && !recorded) continue
    task.status = next
    if (next === 'blocked') task.reason = failed.length > 0
      ? `reconciled: child ${failed[0].sessionId} ended with ${failed[0].stopReason}`
      : `reconciled: child ${vanishedFailed[0].childId} vanished from runtime without a returned message`
    task.revision = (Number.isSafeInteger(task.revision) ? task.revision : 1) + 1
    task.updatedAt = now()
    const vanishedNote = disappeared.length === 0 ? '' : `; ${disappeared.length} of them had disappeared from the runtime (no subagent/end arrived)`
    const text = next === 'blocked'
      ? (failed.length > 0
        ? `Task blocked: child ${failed[0].sessionId} ended with ${failed[0].stopReason}${vanishedNote}`
        : `Task blocked: child ${vanishedFailed[0].childId} vanished from runtime without a returned message${vanishedNote}`)
      : next === 'review'
        ? `Task moved to review: its ${linked.length} linked child session(s) finished with a returned message${vanishedNote}`
        : `Task stayed active: its ${linked.length} linked child session(s) have no returned completion message${vanishedNote}`
    timeline(task, 'reconciled', 'orchestrator', text, { sessionIds: linked }, limit)
    result.fixed += 1
    if (next !== 'active') result[next] += 1
    result.ids.push(task.id)
  }
  return result
}

/**
 * Release role rows whose recorded child the RUNTIME proves it no longer holds.
 * A row is released only when the runtime answers "gone" AND the row still claims work;
 * an unanswered runtime leaves every row as it was - the ledger never invents a liveness flag.
 * A child still running in another process on the workspace is not in this runtime either.
 *
 * @param board - Parsed board; mutated in place.
 * @param gone - `(childId) => boolean`, true only when the runtime proves it holds no such child.
 * @returns The released rows as `{sessionId, role, taskId}`, so a caller can quote them.
 */
export function releaseGoneAgents(board, gone) {
  const released = []
  const rows = Array.isArray(board?.agents) ? board.agents : []
  for (const agent of rows) {
    if (agent === null || typeof agent !== 'object') continue
    const sessionId = typeof agent.sessionId === 'string' ? agent.sessionId : ''
    if (sessionId === '') continue
    const taskId = typeof agent.currentTaskId === 'string' ? agent.currentTaskId : ''
    // A row that claims no work is already free; releasing it would be a write with no news.
    if (agent.status !== 'active' && taskId === '') continue
    let vanished = false
    try {
      vanished = typeof gone === 'function' && gone(sessionId) === true
    } catch {
      vanished = false
    }
    if (!vanished) continue
    released.push({ sessionId, role: typeof agent.role === 'string' ? agent.role : '', taskId })
    agent.status = 'sleeping'
    agent.currentTaskId = null
    agent.updatedAt = now()
  }
  return released
}

/**
 * Mark role rows with what the ledger can actually know.
 *
 * WHY THIS EXISTS. A specialist session belongs to the chat that started it, so after
 * that chat ends the row is a tombstone - and nothing used to clear it. Measured on a
 * real board (2026-10-30): a role still read `active` four days after its chat died, its
 * lastTaskId pointed at a task that had been removed, and the panel header counted it as
 * a running subagent. The ledger cannot ask the runtime whether a session is live, so it
 * reports the two things it CAN prove: the task it claims is gone, and it has not been
 * touched for a day.
 *
 * @param board - Parsed board.
 * @returns Copies of the role rows with `stale` and/or `orphan` set.
 */
export function annotateAgents(board, staleAfterMs = STALE_AFTER_MS) {
  const ids = new Set((Array.isArray(board?.tasks) ? board.tasks : []).map((task) => task.id))
  const nowMs = Date.now()
  const rows = Array.isArray(board?.agents) ? board.agents : []
  // A ROLE IS (name, preset), and the LEDGER must say when it cannot be one. `preset` is the
  // child's tool composition: a row without one predates the roster, so reusing its session
  // would run a brief on a composition nobody chose (`legacy`). Two rows with one name and two
  // presets is the AUDIT split that never happened - the old ledger keyed on the label alone
  // and let the later write win silently (`conflict`).
  //
  // WHY THE CHAT IS PART OF THE KEY. A specialist session belongs to the chat that started
  // it, so the same role in two chats is two rows - the normal shape, not a collision. The
  // name collides only when ONE chat holds two rows for it; counting rows across the whole
  // board would flag every per-chat role the moment a second chat delegated.
  const byLabel = new Map()
  for (const row of rows) {
    const label = normalizeAgentRole(row?.role)
    if (label === '') continue
    const key = `${label}|${typeof row?.chatSessionId === 'string' ? row.chatSessionId : ''}`
    byLabel.set(key, (byLabel.get(key) ?? 0) + 1)
  }
  return rows.map((agent) => {
    const lastTaskId = typeof agent.lastTaskId === 'string' ? agent.lastTaskId : ''
    const orphan = lastTaskId !== '' && !ids.has(lastTaskId)
    const updated = Date.parse(String(agent.updatedAt ?? agent.createdAt ?? ''))
    const stale = Number.isNaN(updated) ? false : nowMs - updated > staleAfterMs
    const legacy = typeof agent.preset !== 'string' || agent.preset.trim() === ''
    const conflict = (byLabel.get(`${normalizeAgentRole(agent.role)}|${typeof agent.chatSessionId === 'string' ? agent.chatSessionId : ''}`) ?? 0) > 1
    return {
      ...agent,
      ...(orphan ? { orphan: true } : {}),
      ...(stale ? { stale: true } : {}),
      ...(legacy ? { legacy: true } : {}),
      ...(conflict ? { conflict: true } : {}),
    }
  })
}

/**
 * The rows file: what the panel draws, in one small document beside the board.
 *
 * WHY. The panel reads a workspace file, and a 13 MB board is written whole only on the
 * snapshot threshold, so the file it read lagged behind the journal. This projection carries
 * only the fields the panel renders - no timeline, no scope prose - so it costs a fraction of
 * the board. It is DERIVED: written after every confirmed board write and rebuilt from the
 * journal on load, so a timer window (and a kill inside it) can no longer leave it behind.
 */
export const ROWS_FILE = 'taskboard.rows.json'
/** The fields the panel renders: the card, the list row and the filter all read only these. */
export const ROW_FIELDS = ['id', 'chatId', 'title', 'status', 'role', 'preset', 'route', 'inline', 'priority', 'class', 'changeClass', 'baseCommit', 'expectedFiles', 'expectedNetLines', 'severity', 'classBy', 'checkpoint', 'break', 'owner', 'reason', 'childSessionIds', 'revision', 'updatedAt']

/** The panel's projection of one board: a valid JSON document, one row per line. */
export function rowsText(board) {
  const tasks = Array.isArray(board?.tasks) ? board.tasks : []
  const rows = tasks.map((task) => {
    const row = {}
    for (const field of ROW_FIELDS) if (task?.[field] !== undefined) row[field] = task[field]
    return JSON.stringify(row)
  })
  return `{"version":${JSON.stringify(board?.version ?? 1)},"revision":${Number.isSafeInteger(board?.revision) ? board.revision : 0},"at":${JSON.stringify(new Date().toISOString())},"tasks":[${rows.length === 0 ? '' : '\n'}${rows.join(',\n')}${rows.length === 0 ? '' : '\n'}]}\n`
}

/** Write the projection atomically: a reader never sees half a document. */
export function writeRowsNow(path, board) {
  const target = join(dirname(path), ROWS_FILE)
  const text = rowsText(board)
  const temp = `${target}.${process.pid}.tmp`
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(temp, text, 'utf8')
  renameSync(temp, target)
  return Buffer.byteLength(text, 'utf8')
}

/** The array methods that write in place; a nested call through one marks its row. */
export const WRITE_ARRAY_METHODS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin'])

/**
 * The board a mutate callback sees, with every write recorded.
 *
 * WHY A TRACKER AND NOT A DIFF. A callback changes rows in place (`task.title = …`), so "which
 * rows changed" cannot be read off the callback's result; and diffing the previous board would
 * mean serializing all 1553 rows (≈90 ms) on every operation - the cost the journal exists to
 * remove. Rows are wrapped on READ, so only the rows the callback actually touches are ever
 * wrapped, and a write anywhere inside one records its id.
 *
 * @param board - The board about to be handed to the callback.
 * @returns `{view, delta(after)}`: the board to pass on, and the rows/removals/agents to journal.
 */
