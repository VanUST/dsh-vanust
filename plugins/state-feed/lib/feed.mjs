/**
 * PURPOSE
 *   Compose the two model-visible state messages: L1 (the cold-start block a root session gets
 *   once) and L2 (the small delta for a turn boundary whose state hash changed).
 *
 * WHAT IS READ
 *   The projections the project-state core generated: `state/views/digest.md`,
 *   `state/views/board.md`, `state/views/snapshot.md`, plus `state/plan.yaml` when it exists.
 *   Also `docs/ARCHITECTURE.md` — the architecture page the orchestration must see — hard-capped
 *   for L1. Nothing here writes state, and nothing parses the projections back into an entity model.
 *
 * DETERMINISM
 *   The text is a pure function of those files (no clock), so the content hash is a stable
 *   "did the state change" signal: the same state always produces the same hash.
 */

import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const L1_HEADER = 'STATE (L1, generated — do not edit the projections): the project state of this workspace.'
export const L2_HEADER = 'STATE (L2, delta): the project state changed since the last turn.'
export const L2_LIMIT_BYTES = 1200

/** The architecture page L1 carries, relative to the workspace. */
export const ARCHITECTURE_PATH = 'docs/ARCHITECTURE.md'
/**
 * Hard cap of the architecture section. The page travels inside L1, so it must stay a few
 * kilobytes; over the cap the section keeps whole lines within the budget and ends with a
 * marker that names the file, the budget and the real size — a visible cut, not a silent one.
 *
 * Raised three times: 19456 (19 KiB) cut the page at 21295 bytes, 22528 (22 KiB) carried it,
 * then 23040 (22.5 KiB) carried 22674. The page is now 24318 bytes because the five contracts
 * CT-RESTORE, CT-DEBT, CT-REQUIREMENT, CT-DRIFT and the coverage matrix were added after the
 * last review without a budget review; 24576 (24 KiB) carries it with 258 bytes to spare. A page
 * past this is still cut and marked, never silently truncated.
 */
export const ARCHITECTURE_LIMIT_BYTES = 24576

const utf8 = (text) => Buffer.byteLength(text ?? '', 'utf8')

const readIf = (path) => {
  try {
    return existsSync(path) ? readFileSync(path, 'utf8') : null
  } catch {
    return null
  }
}

/**
 * The architecture page's state as one comparable word: `absent` (no file), `empty` (the file
 * exists and carries no text) or `text:<16 hex of the raw bytes>`. The two no-content states are
 * named apart because they mean different things to the reader, and a hash built from the raw
 * bytes alone would give both the same value and hide the difference.
 */
function tagOfPage(raw) {
  if (raw === null) return 'absent'
  if (raw.trim() === '') return 'empty'
  return `text:${createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16)}`
}

/** The architecture tag `readState` appended to a state hash (`<sha256>.<tag>`), or null. */
function tagOfHash(hash) {
  const text = String(hash ?? '')
  const at = text.indexOf('.')
  return at < 0 ? null : text.slice(at + 1)
}

/** The longest prefix of `text` whose UTF-8 length is at most `budget` bytes. */
function prefixBytes(text, budget) {
  if (budget <= 0) return ''
  const buffer = Buffer.from(text, 'utf8')
  // A byte cut through a multibyte character decodes to U+FFFD, three bytes, and can push the
  // prefix back past the budget (Node's UTF-8 decoder replaces invalid data: buffer.html,
  // "Buffer and character encodings"), so the cut steps back to a character boundary.
  let prefix = buffer.subarray(0, Math.min(buffer.length, budget)).toString('utf8')
  while (utf8(prefix) > budget) prefix = prefix.slice(0, -1)
  return prefix
}

/**
 * The architecture text as L1 carries it: whole lines within `limit` bytes, or the kept prefix
 * followed by a marker naming the cut. A file under the cap is returned unchanged (trimmed), so
 * a small architecture page is delivered whole.
 *
 * @param {string} raw - the architecture file's text.
 * @param {number} [limit] - the section budget, marker included.
 * @returns {string}
 */
export function architectureExcerpt(raw, limit = ARCHITECTURE_LIMIT_BYTES) {
  const source = String(raw)
  // The marker reports the file's own size, so it counts the bytes on disk, not the trimmed text.
  const total = utf8(source)
  const text = source.replace(/\r\n/g, '\n').trim()
  if (utf8(text) <= limit) return text
  const marker = `\n[architecture truncated: the section budget is ${limit} bytes and the file is ${total}; read ${ARCHITECTURE_PATH} for the rest]`
  const budget = limit - utf8(marker)
  const kept = []
  for (const line of text.split('\n')) {
    const candidate = `${kept.join('\n')}${kept.length > 0 ? '\n' : ''}${line}`
    if (utf8(candidate) > budget) break
    kept.push(line)
  }
  // A page whose first line alone is past the budget has no line boundary to cut on. The section
  // then keeps the fragment of that line which fits, so it carries visible text and the marker
  // that names the cut — never the marker alone over an empty section.
  if (kept.length === 0) return `${prefixBytes(text, budget)}${marker}`
  return `${kept.join('\n')}${marker}`
}

/** Read the projection set; `ok: false` means there is no state to deliver. */
export function readState(cwd) {
  if (typeof cwd !== 'string' || cwd === '') return { ok: false, reason: 'no-cwd' }
  const views = join(cwd, 'state', 'views')
  const digest = readIf(join(views, 'digest.md'))
  if (digest === null) return { ok: false, reason: 'no-state' }
  const board = readIf(join(views, 'board.md')) ?? ''
  const snapshot = readIf(join(views, 'snapshot.md')) ?? ''
  const plan = readIf(join(cwd, 'state', 'plan.yaml'))
  // The architecture page is not a projection, but the orchestration must see it in L1. The RAW
  // file joins the hash, not the capped excerpt: an edit past the cap still moves the hash, so the
  // next turn gets a delta instead of missing a change L1 could not show. A missing file is a
  // named state (`architecture: null`), a file with no text is another (`architecture: ''`):
  // composeL1 names the one it is, and the hash keeps them apart (see `tagOfPage`).
  const architectureRaw = readIf(join(cwd, ARCHITECTURE_PATH))
  const architecture = architectureRaw === null ? null : architectureExcerpt(architectureRaw)
  const architectureTag = tagOfPage(architectureRaw)
  // The plan is part of the state: `regenerateViews` writes `state/plan.yaml` from the analysis
  // records, and an initiative that changed stage without moving a task moves only the plan. The
  // plan therefore joins the hash, so its change is a delta, not a silent edit the session misses.
  // The architecture tag rides at the END of the hash: the digest says the state moved, the tag
  // says which architecture state it moved to, so a delta can carry the section itself.
  const hash = `${createHash('sha256').update(`${digest}\u0000${board}\u0000${snapshot}\u0000${plan ?? ''}\u0000${architectureRaw ?? ''}`, 'utf8').digest('hex')}.${architectureTag}`
  return { ok: true, digest, board, snapshot, plan, architecture, architectureTag, hash }
}

/**
 * The body of the `## Architecture` section, shared by L1 and by the delta an architecture change
 * produces. A page with text is delivered as it is (already cut by `architectureExcerpt`); the
 * two states without text name the file and say which one it is.
 */
function architectureBody(state) {
  if (typeof state.architecture === 'string' && state.architecture.trim() !== '') return state.architecture.trim()
  if (state.architecture === '') return `${ARCHITECTURE_PATH} is empty: the file exists and carries no text to deliver.`
  return `${ARCHITECTURE_PATH} is absent: this workspace has no architecture page to deliver.`
}

/** L1: header + digest + open tasks + plan + architecture + last snapshot. Composed once. */
export function composeL1(state) {
  const parts = [L1_HEADER, '', state.digest.trim()]
  if (typeof state.board === 'string' && state.board.trim() !== '') parts.push('', ...openTaskLines(state.board, state.snapshot))
  if (typeof state.plan === 'string' && state.plan.trim() !== '') {
    parts.push('', '## Plan', '', state.plan.trim())
  }
  // After the plan and before the last snapshot: the architecture says what the project is, the
  // snapshot says where it is now. A page that is not deliverable keeps its section and names the
  // path, so the reader learns the page is missing (or empty) instead of assuming the state feed
  // never carries one.
  parts.push('', '## Architecture', '', architectureBody(state))
  if (state.snapshot.trim() !== '') {
    parts.push('', '## Last snapshot', '', state.snapshot.trim())
  }
  return parts.join('\n')
}

/**
 * The task statuses whose titles the block lists, the same three the digest's "Open work" calls
 * open: `open`, `active` and `review` (`plugins/project-state/lib/core.mjs:29` names all six
 * task statuses). A `blocked` task is not listed, but it is still UNCLOSED for the counter.
 */
const OPEN_STATUSES = ['open', 'active', 'review']

/** The task statuses that are closed; every other status is an unclosed task. */
const CLOSED_STATUSES = ['done', 'cancelled']

/** How many titles the open-tasks section lists before it says how many are left. */
export const OPEN_TASK_ROWS = 12

/**
 * Every task row of `state/views/board.md`, in board order.
 *
 * The board is the projection the feed already reads, and its table is the only row format:
 * `## <status> (<count>)` opens a section, then `| TASK-nnn | title | reqs | steps | chore |`
 * rows follow.
 *
 * @param {string} board - the board projection's text.
 * @returns {{id: string, title: string, status: string}[]}
 */
function boardTasks(board) {
  const tasks = []
  let status = null
  for (const line of String(board ?? '').split('\n')) {
    const section = /^##\s+(\S+)\s+\((\d+)\)\s*$/.exec(line.trim())
    if (section !== null) {
      status = section[1]
      continue
    }
    if (status === null) continue
    const row = /^\|\s*(TASK-\d+)\s*\|\s*(.*?)\s*\|/.exec(line)
    if (row !== null) tasks.push({ id: row[1], title: row[2], status })
  }
  return tasks
}

/**
 * The agents the ledger records as working, read from the snapshot projection's own line
 * (`- active agents: N`, rendered by project-state from the task rows' session statuses). It is
 * the ledger's record, not a live probe: a session that has settled reads as not working.
 *
 * @param {string} snapshot - the snapshot projection's text.
 * @returns {number}
 */
export function recordedAgents(snapshot) {
  const match = /^- active agents:\s*(\d+)\s*$/m.exec(String(snapshot ?? ''))
  return match === null ? 0 : Number(match[1])
}

/**
 * The `## Open tasks` block: one counter line with the three figures the owner named, then the
 * titles of the open tasks with their status, at most `OPEN_TASK_ROWS` of them and a `+N more`
 * line when the board holds more. An empty board says so instead of leaving the heading alone.
 *
 * The counter reads `unclosed: N, active: A, agents: G`:
 *   - unclosed - every task that is not done and not cancelled (blocked included);
 *   - active   - the tasks whose status is exactly `active`;
 *   - agents   - the sessions the ledger records as still working, from the snapshot's own
 *                `- active agents:` line, not a live runtime probe.
 *
 * @param {string} board - the board projection's text.
 * @param {string} snapshot - the snapshot projection's text (the agents figure).
 * @returns {string[]} the block's lines, without the blank line that separates it from the rest.
 */
export function openTaskLines(board, snapshot = '') {
  const tasks = boardTasks(board)
  const open = tasks.filter((task) => OPEN_STATUSES.includes(task.status))
  const unclosed = tasks.filter((task) => !CLOSED_STATUSES.includes(task.status)).length
  const active = tasks.filter((task) => task.status === 'active').length
  const lines = ['## Open tasks', '', `unclosed: ${unclosed}, active: ${active}, agents: ${recordedAgents(snapshot)}`]
  if (open.length === 0) return [...lines, '', 'no open tasks']
  lines.push('')
  for (const task of open.slice(0, OPEN_TASK_ROWS)) lines.push(`- ${task.id} [${task.status}] ${task.title}`)
  if (open.length > OPEN_TASK_ROWS) lines.push(`- +${open.length - OPEN_TASK_ROWS} more (state/views/board.md)`)
  return lines
}

/** The open-work bullets of the digest, used as the body of a delta. */
function openWork(digest) {
  const lines = digest.split('\n')
  const start = lines.findIndex((line) => line.trim() === '## Open work')
  if (start < 0) return []
  const bullets = []
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break
    if (line.trim().startsWith('- ')) bullets.push(line.trim())
  }
  return bullets.slice(0, 8)
}

/** The counts block of the snapshot (`- REQ: …` …), for a compact delta. */
function counts(snapshot) {
  return snapshot.split('\n').filter((line) => /^- (REQ|DECISION|TASK|TEST|DEBT|DRIFT|last journal event):/.test(line.trim())).map((line) => line.trim())
}

/**
 * Truncate on a line boundary with a fixed marker.
 *
 * A section header whose rows were cut is dropped with them: keeping `## Counts` alone (and
 * the blank line after it) is the artefact a reader saw as "a header with nothing under it",
 * and it says less than the marker that follows.
 */
function cap(text, limit) {
  if (utf8(text) <= limit) return text
  const marker = '\n[state delta truncated; read state/views/digest.md]'
  const budget = limit - utf8(marker)
  const kept = []
  for (const line of text.split('\n')) {
    if (utf8(`${kept.join('\n')}\n${line}`) > budget) break
    kept.push(line)
  }
  // Work back over what is left: trailing blanks, then a header left with no rows under it. A
  // section whose preamble survived but none of its rows did (its counts line, say) goes too,
  // so the marker never follows a heading that promises rows the cut removed.
  for (;;) {
    while (kept.length > 0) {
      const last = kept[kept.length - 1]
      if (last.trim() === '' || last.startsWith('## ')) kept.pop()
      else break
    }
    const header = kept.findLastIndex((line) => line.startsWith('## '))
    if (header < 0) break
    // A section is complete when at least one row survived: a dash row, or the empty-board
    // sentence that stands in for rows. Its counts line alone is not a row.
    const hasRows = kept.slice(header + 1).some((line) => {
      const text = line.trim()
      return text.startsWith('- ') || text === 'no open tasks'
    })
    if (hasRows) break
    kept.length = header
  }
  return `${kept.join('\n')}${marker}`
}

/**
 * L2: one aggregated delta for a turn, never more than `limit` bytes — except the delta an
 * architecture change produces, which appends the `## Architecture` section (itself already cut
 * to `ARCHITECTURE_LIMIT_BYTES`) after that budget. The section is the one thing a warm session
 * cannot get from the projections: a hash line alone says the page moved but not how.
 *
 * The architecture section is appended after `cap`, not inside it, so the delta budget can never
 * cut it and leave a heading with no rows behind.
 *
 * @param {{snapshot: string, digest: string, board: string, hash: string, architecture?: string|null, architectureTag?: string}} state - the state NOW.
 * @param {string} previousHash - the hash the session already saw.
 */
export function composeL2(state, previousHash) {
  const parts = [L2_HEADER]
  const hasBoard = typeof state.board === 'string' && state.board.trim() !== ''
  // With a board, the delta carries only the counters a reader acts on; the full status table
  // lives in the snapshot and the open list needs the byte budget. Without a board there is no
  // open list, so the full counts table is kept.
  const countLines = counts(state.snapshot).filter((line) => !hasBoard || /^- (TASK|DEBT|DRIFT):/.test(line))
  if (countLines.length > 0) parts.push('', '## Counts', '', ...countLines)
  // THE BOARD IS THE OPEN-WORK LIST WHEN IT EXISTS. The digest's bullets are the same tasks;
  // carrying both duplicated every title and pushed the second copy past the byte cap, cutting
  // the tail of the real open list. Keep the digest bullets only when there is no board.
  if (!hasBoard) {
    const bullets = openWork(state.digest)
    if (bullets.length > 0) parts.push('', '## Open work', '', ...bullets)
  }
  if (hasBoard) parts.push('', ...openTaskLines(state.board, state.snapshot))
  if (parts.length <= 4) parts.push('', 'state/views changed; read state/views/digest.md for the current summary.')
  const delta = cap(parts.join('\n'), L2_LIMIT_BYTES)
  // A hash without a tag came from somewhere else than `readState` (a test fixture, an older
  // caller): nothing says the architecture moved, so the delta stays the ordinary small one.
  const previousTag = tagOfHash(previousHash)
  const architectureMoved = previousTag !== null
    && typeof state.architectureTag === 'string'
    && state.architectureTag !== previousTag
  if (!architectureMoved) return delta
  return `${delta}\n\n## Architecture\n\n${architectureBody(state)}`
}

/**
 * A complete UserMessage for `agent.inject()`: model-visible, logged by the harness as
 * user/message.
 *
 * WHY THE `id` IS MANDATORY. `inject()` takes an already-built `UserMessage` and the session
 * persists it verbatim; it never stamps an identity of its own. `createUserMessage()` in
 * `@deepseek-ai/dsh-llm` is where that identity comes from, and this plugin composes its
 * message without importing the harness LLM package — so it must supply the id itself. A
 * message without one is written to the log anyway and every later load is refused with
 * `session event at seq N lacks an identified message`, which takes the whole session (not
 * just this message) down with it.
 */
export function stateMessage(text) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'state-feed', form: 'snapshot', sections: [{ name: 'state-feed', text }] },
  }
}
