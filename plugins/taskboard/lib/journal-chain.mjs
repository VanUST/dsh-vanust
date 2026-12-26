/**
 * The journal line as a verified record, and the three reads that decide what a load may trust.
 *
 * Nothing here owns state: readTail returns what it read, readCovered returns what the
 * snapshot covers, repairTornTail cuts an unacknowledged last line. The board state, the chain
 * tip and the confirmed/unverified maps stay with createStore (store.mjs), which decides when a
 * read is applied and when an append is refused.
 */
import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync, truncateSync } from 'node:fs'

/** sha256 of one row exactly as the event stored it. */
export const rowHash = (row) => createHash('sha256').update(JSON.stringify(row)).digest('hex')

/**
 * sha256 of one event's content plus the previous record's hash. The values are joined explicitly
 * (not the serialized object), so the hash does not depend on property order in the line.
 */
export const recordHash = (prev, event) => createHash('sha256').update([
  prev,
  String(event.at ?? ''),
  String(event.op ?? ''),
  String(event.revision ?? ''),
  JSON.stringify(Array.isArray(event.rows) ? event.rows : []),
  JSON.stringify(Array.isArray(event.removed) ? event.removed : []),
  JSON.stringify(Array.isArray(event.agents) ? event.agents : null),
  JSON.stringify(Array.isArray(event.order) ? event.order : null),
].join('|')).digest('hex')

/** The verification record an event carries: its rows' hashes, its own hash, and its link back. */
export const checkOf = (event, prev) => {
  const rows = {}
  for (const row of Array.isArray(event.rows) ? event.rows : []) {
    if (row !== null && typeof row === 'object' && typeof row.id === 'string') rows[row.id] = rowHash(row)
  }
  const hash = recordHash(prev, event)
  return { prev, hash, rows }
}


/**
 * Read the events file from a byte offset.
 *
 * A line that ends with a newline was a COMPLETE record; when it does not parse it is `damaged`
 * and the read stops before it, so the close can refuse instead of dropping it. Bytes after the
 * last whole line without a newline are a torn write that was never acknowledged: `torn` is their
 * size, they are not applied, and the next append drops them.
 */
export function readTail(path, from, until = null) {
  if (!existsSync(path)) return { events: [], offset: from, torn: 0, damaged: null }
  const fileSize = statSync(path).size
  const size = until === null ? fileSize : Math.min(fileSize, until)
  if (size <= from) return { events: [], offset: from, torn: 0, damaged: null }
  // Read only the tail, not the whole journal: a 13 MB journal with a 20 KB tail must cost the
  // tail, or every operation pays the file (measured: 19 ms against 1 ms on a 12.9 MB board).
  const buffer = Buffer.alloc(size - from)
  const fd = openSync(path, 'r')
  try {
    readSync(fd, buffer, 0, buffer.length, from)
  } finally {
    closeSync(fd)
  }
  const text = buffer.toString('utf8')
  const events = []
  let consumed = 0
  let lineStart = 0
  let damaged = null
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', lineStart)) {
    const line = text.slice(lineStart, at)
    const end = at + 1
    if (line.trim() === '') {
      consumed = end
      lineStart = end
      continue
    }
    let parsed
    try {
      parsed = JSON.parse(line)
    } catch {
      damaged = {
        line: events.length + 1,
        offset: from + Buffer.byteLength(text.slice(0, lineStart), 'utf8'),
      }
      break
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      damaged = {
        line: events.length + 1,
        offset: from + Buffer.byteLength(text.slice(0, lineStart), 'utf8'),
      }
      break
    }
    events.push(parsed)
    consumed = end
    lineStart = end
  }
  const offset = from + Buffer.byteLength(text.slice(0, consumed), 'utf8')
  return { events, offset, torn: damaged === null ? Math.max(0, size - offset) : 0, damaged }
}

/**
 * Verify the journal the snapshot COVERS: parse every record up to the snapshot offset and run the
 * chain. A snapshot is the writer's own cache, not a signature; a record damaged or edited inside
 * the covered prefix must be visible on a cold load, or a lone hand edit would be hidden by the
 * very file that is supposed to summarise it (observed: the close accepted a covered record whose
 * hash no longer matched).
 */
export function readCovered(path, end) {
  const tail = readTail(path, 0, end)
  if (tail.damaged !== null) return { events: tail.events, damaged: tail.damaged, torn: 0 }
  if (tail.offset < end) return { events: tail.events, damaged: null, torn: end - tail.offset }
  return { events: tail.events, damaged: null, torn: 0 }
}

/**
 * Drop a torn, never-acknowledged tail: if the file does not end with a newline, cut it back to
 * the byte after the last newline. Nothing that ends a line is touched.
 */
export function repairTornTail(path) {
  if (!existsSync(path)) return false
  const size = statSync(path).size
  if (size === 0) return false
  const chunk = Math.min(size, 64 * 1024)
  const head = Buffer.alloc(chunk)
  const fd = openSync(path, 'r')
  try {
    readSync(fd, head, 0, chunk, size - chunk)
  } finally {
    closeSync(fd)
  }
  if (head[head.length - 1] === 0x0a) return false
  let keep
  const cut = head.lastIndexOf(0x0a)
  if (cut !== -1) {
    keep = size - chunk + cut + 1
  } else if (chunk === size) {
    keep = 0
  } else {
    const all = readFileSync(path)
    keep = all.lastIndexOf(0x0a) + 1
  }
  truncateSync(path, keep)
  return true
}


/**
 * Apply one event to a board in place. Last write wins per id; a new id is appended, so the task
 * order the export had is kept; `removed` deletes; `order` (only an operation that reorders the
 * board sends it) reorders; `agents` replaces the list whole.
 */
export function applyEvent(board, event) {
  if (Array.isArray(event.rows)) {
    const index = new Map(board.tasks.map((task, at) => [task?.id, at]))
    for (const row of event.rows) {
      if (row === null || typeof row !== 'object' || typeof row.id !== 'string') continue
      const at = index.get(row.id)
      if (at === undefined) {
        index.set(row.id, board.tasks.length)
        board.tasks.push(row)
      } else {
        board.tasks[at] = row
      }
    }
  }
  if (Array.isArray(event.removed) && event.removed.length > 0) {
    const gone = new Set(event.removed)
    board.tasks = board.tasks.filter((task) => !gone.has(task?.id))
  }
  if (Array.isArray(event.order)) {
    const byId = new Map(board.tasks.map((task) => [task.id, task]))
    const ordered = event.order.map((id) => byId.get(id)).filter((task) => task !== undefined)
    for (const task of board.tasks) if (!event.order.includes(task.id)) ordered.push(task)
    board.tasks = ordered
  }
  if (Array.isArray(event.agents)) board.agents = event.agents
  if (Number.isSafeInteger(event.revision)) board.revision = event.revision
}
