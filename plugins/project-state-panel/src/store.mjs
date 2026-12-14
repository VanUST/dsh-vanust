/* Store and transport: the read/parse/validate helpers, the loaders, the analysis model, the command request builders and the edit helpers. No rendering. */
import { ANALYSIS_DIR, INDEX_PATH, KIND_DIR, STATUS_RELEVANCE, TASK_STATUS_CHOICES, h } from './core.mjs'
import { Status } from './components.mjs'

export function statusRank(status) {
  return Object.prototype.hasOwnProperty.call(STATUS_RELEVANCE, status) ? STATUS_RELEVANCE[status] : 6
}

export function byIdAsc(left, right) {
  return String(left.id).localeCompare(String(right.id))
}

/**
 * THE ROW THE OWNER JUST CHANGED KEEPS ITS PLACE. Sorting by relevance puts a closed task at
 * the bottom of the board, so the row jumped thousands of pixels and every row between moved
 * while the request was still in flight. A pinned id is put back at the index it had on the
 * previous paint; the pin ends on the next deliberate action (another sort, view or filter,
 * or a fresh panel), when the board is free to settle into its own order.
 */
export function pinOrder(sorted, pinnedIds, previous) {
  if (pinnedIds === null || pinnedIds === undefined || pinnedIds.size === 0) return sorted
  const list = sorted.slice()
  for (const id of pinnedIds) {
    const at = list.findIndex((row) => row.id === id)
    const was = previous.get(id)
    if (at === -1 || was === undefined || was === at) continue
    const moved = list.splice(at, 1)
    list.splice(Math.min(was, list.length), 0, moved[0])
  }
  return list
}

/** A copy, sorted: the callers pass projection rows and must never see them reordered. */
export function sortTasks(rows, sort) {
  const list = Array.isArray(rows) ? rows.slice() : []
  if (sort === 'updated') {
    return list.sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')) || byIdAsc(left, right))
  }
  if (sort === 'status') {
    return list.sort((left, right) => String(left.status ?? '').localeCompare(String(right.status ?? '')) || String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')) || byIdAsc(left, right))
  }
  if (sort === 'title') {
    return list.sort((left, right) => String(left.title ?? '').toLowerCase().localeCompare(String(right.title ?? '').toLowerCase()) || byIdAsc(left, right))
  }
  return list.sort((left, right) => (statusRank(left.status) - statusRank(right.status))
    || ((Number(right.stepsDone) || 0) - (Number(left.stepsDone) || 0))
    || String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? ''))
    || byIdAsc(left, right))
}

/** Unfinished = not done and not cancelled; active = the status "active" itself. */
export function taskCounts(tasks) {
  let unfinished = 0
  let active = 0
  for (const row of Array.isArray(tasks) ? tasks : []) {
    if (row?.status === 'active') active += 1
    if (row?.status !== 'done' && row?.status !== 'cancelled') unfinished += 1
  }
  return { unfinished, active }
}

/** The root session of a chat: a child's work is the chat's work (same walk as the taskboard). */
export function chatRootOf(sessionId, sessionsById) {
  if (typeof sessionId !== 'string' || sessionId === '') return ''
  let id = sessionId
  for (let hop = 0; hop < 8; hop += 1) {
    const parent = sessionsById?.[id]?.parentId
    if (typeof parent !== 'string' || parent === '') break
    if (sessionsById?.[parent] === undefined) break
    id = parent
  }
  return id
}

/** Live child sessions of this chat: a running subagent of the chat root, never the current one. */
export function activeSubagents(sessionsById, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return 0
  const root = chatRootOf(sessionId, sessionsById)
  let count = 0
  for (const [id, summary] of Object.entries(sessionsById ?? {})) {
    if (id === sessionId) continue
    if (summary?.origin !== 'subagent' || summary?.running !== true) continue
    if (chatRootOf(id, sessionsById) === root) count += 1
  }
  return count
}

/**
 * One list row: index.json carries id/status/reqId (and sometimes steps), the entity
 * frontmatter carries title, steps/stepsDone, reqIds and updatedAt. Read-only merge.
 */
/**
 * THE RUN A ROW SHOWS: a child the board reports running is «работает» since it linked to
 * this task; a task in review whose child finished is «ждёт приёмки» since that moment. Both
 * facts are the board's (startedAt/endedAt of the child row), never the session's creation
 * time - a reused role session would make fresh work read as hours old (OV-4).
 */
export function runOfSessions(status, sessions) {
  // THE SESSION'S OWN START RIDES ALONG: the tooltip names both marks, and the label keeps
  // the run's start. The key is added only when the board recorded one, so an old row keeps
  // exactly the shape it had and no reader has to guess what null means.
  const sessionStart = (session) => (typeof session?.run?.sessionStartedAt === 'string' && session.run.sessionStartedAt !== ''
    ? { sessionStartedAt: session.run.sessionStartedAt }
    : {})
  const working = sessions.filter((session) => session?.run?.state === 'working')
  if (working.length > 0) {
    const starts = working.map((session) => (typeof session.run.startedAt === 'string' ? session.run.startedAt : '')).filter((value) => value !== '').sort()
    return { state: 'working', at: starts[0] ?? '', childSessionId: working[0].sessionId, ...sessionStart(working[0]) }
  }
  const waiting = sessions.filter((session) => session?.run?.state === 'waiting')
  if (status === 'review' && waiting.length > 0) {
    const ends = waiting.map((session) => (typeof session.run.endedAt === 'string' ? session.run.endedAt : '')).filter((value) => value !== '').sort()
    return { state: 'waiting', at: ends[ends.length - 1] ?? '', childSessionId: waiting[0].sessionId, ...sessionStart(waiting[0]) }
  }
  return null
}

/**
 * The row's time cell. Without a run it keeps the old fact (when the row last changed); with
 * one it names the state the owner asked for and how long it has held.
 */
export function runLabel(row, nowMs = Date.now()) {
  const run = row?.run ?? null
  if (run === null) return relativeLabel(row?.updatedAt, nowMs)
  const state = run.state === 'working' ? 'working' : 'awaiting acceptance'
  const since = durationLabel(run.at, nowMs)
  return since === '' ? state : state + ' · ' + since
}

/** The full timestamps behind the label, so nothing is lost to the short form. */
export function runTitle(row) {
  const run = row?.run ?? null
  if (run === null) return row?.updatedAt === '' || row?.updatedAt === undefined ? 'No updatedAt in the projection' : row.updatedAt
  const what = run.state === 'working' ? 'Current run started' : 'Child finished, waiting for acceptance'
  const at = run.at === '' ? 'at a time the board did not record' : run.at
  // BOTH MARKS, because they answer different questions: when this run began on the task,
  // and when the session behind it was opened (a reused role session is far older).
  // A board that recorded no session start keeps the sentence it always had.
  const sessionStart = typeof run.sessionStartedAt === 'string' && run.sessionStartedAt !== ''
    ? ' · session started ' + run.sessionStartedAt
    : ''
  return `${what} ${at}${sessionStart}${run.childSessionId === '' ? '' : ' · child ' + run.childSessionId}`
}

export function taskRow(task, entities, sessionsById = {}, runs = {}) {
  const entity = typeof entities?.get === 'function' ? entities.get(task.id) : undefined
  const fm = entity?.frontmatter ?? {}
  // The index carries the step COUNT; the planned list is in the entity file the drawer
  // fetches on open (a list per task was what pushed the index over one gateway page).
  const steps = typeof task.steps === 'number'
    ? task.steps
    : (Array.isArray(task.steps) ? task.steps.length : (Array.isArray(fm.steps) ? fm.steps.length : 0))
  const rawDone = task.stepsDone !== undefined ? task.stepsDone : fm.stepsDone
  const stepsDone = typeof rawDone === 'number' && Number.isFinite(rawDone) ? rawDone : 0
  const reqIds = requirementIdsOf(task, fm)
  const sessions = taskSessions({ ...fm, status: task.status ?? fm.status }, sessionsById, runs)
  // THE MODEL ROUTE OF THE ROW, deduplicated across its sessions: a task usually has one, a
  // batch can have several. The first is drawn and the rest become "+N" on the same chip.
  const models = []
  let provider = ''
  for (const session of sessions) {
    if (session.model === '') continue
    if (provider === '') provider = session.provider
    if (!models.includes(session.model)) models.push(session.model)
  }
  return {
    id: task.id,
    status: task.status,
    title: titleOf(entity, typeof task.title === 'string' && task.title !== '' ? task.title : task.id),
    human: task.human ?? fm.human,
    reqIds,
    chore: task.chore === true || fm.chore === true,
    steps,
    stepsDone,
    updatedAt: String(fm.updatedAt ?? task.updatedAt ?? ''),
    role: typeof task.role === 'string' && task.role !== '' ? task.role : (typeof fm.role === 'string' ? fm.role : ''),
    preset: typeof task.preset === 'string' && task.preset !== '' ? task.preset : (typeof fm.preset === 'string' ? fm.preset : ''),
    model: models[0] ?? '',
    modelCount: models.length,
    provider,
    inline: task.inline === true || fm.inline === true,
    sessions,
    // LIVE, NOT THE STATUS: a task stays `active` until it is accepted, while its child
    // may be idle or gone. The count is what the list shows beside the status.
    running: sessions.filter((session) => session.running).length,
    run: runOfSessions(task.status ?? fm.status, sessions),
  }
}

/**
 * THE REQUIREMENTS ONE TASK IS LINKED TO. A batch task carries `reqIds` and no `reqId`; the
 * card and the drawer used to read only `reqId`, so a task with two requirements read as
 * "no requirement" there and vanished from a board filtered by either one. One helper, used
 * by the list, the card, the drawer, the filter and the header count, so the four cannot
 * disagree again. Both spellings are folded: the row's and the entity's.
 */
export function requirementIdsOf(row, fm = {}) {
  const single = typeof row?.reqId === 'string' && row.reqId !== ''
    ? [row.reqId]
    : (typeof fm?.reqId === 'string' && fm.reqId !== '' ? [fm.reqId] : [])
  const listed = Array.isArray(row?.reqIds) ? row.reqIds : (Array.isArray(fm?.reqIds) ? fm.reqIds : [])
  const ids = []
  for (const value of [...listed, ...single]) {
    const id = String(value ?? '').trim()
    if (id !== '' && !ids.includes(id)) ids.push(id)
  }
  return ids
}

/**
 * IS THIS A CHORE? A chore is work the board keeps next to the requirement-linked tasks and
 * that the owner may want out of the view. The index row carries the flag; an older or a
 * hand-written TASK may only carry it in its frontmatter, so both are read.
 */
export function isChoreTask(row, fm = {}) {
  return row?.chore === true || fm?.chore === true
}

/**
 * The `/taskboard` request for one owner status change: the board id the TASK records, the
 * target status and the reason. A TASK without a board row is refused with `no_board_row`
 * instead of writing a status the next mirror would overwrite.
 */
export function taskStatusRequest(entity, status) {
  const fm = entity?.frontmatter ?? {}
  const boardId = typeof fm.boardId === 'string' ? fm.boardId.trim() : ''
  if (boardId === '') {
    return { ok: false, code: 'no_board_row', message: 'this TASK has no board row (boardId), so the panel cannot change its status' }
  }
  if (!TASK_STATUS_CHOICES.includes(status)) {
    return { ok: false, code: 'status_invalid', message: `status "${String(status)}" is not one of ${TASK_STATUS_CHOICES.join(', ')}` }
  }
  return { ok: true, boardId, status }
}

/**
 * One `/taskboard` reply, as the command Remote returns it: `value.result` is
 * `{kind:'success', text}` or `{kind:'error', text: "taskboard: CODE; message"}`. A refusal
 * keeps its code so the panel can quote it rather than paraphrase.
 */
export function parseTaskboardReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the taskboard command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the taskboard command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^taskboard:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the taskboard command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the taskboard command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the taskboard command refused the change' }
  return { ok: true, payload }
}

/** One `/taskboard` op through the command Remote; the same transport the Tasks panel uses. */
export async function runTaskboard(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the status cannot be changed' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, `/taskboard ${JSON.stringify(op)}`, [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseTaskboardReply(result)
}

/**
 * Change one task status AS THE OWNER. The board owns a task's status, so the write goes
 * there (`owner-status`, a compare-and-set on the revision the panel just read), and the
 * mirror moves the TASK in `state/` and the projections with it. The panel itself writes no
 * file: it reads the TASK for its `boardId`, reads the row's revision, then asks the board.
 */
export async function changeTaskStatus(remote, sessionId, { taskId, status, reason = '', signal }) {
  const entity = await loadEntity(remote, sessionId, taskId, 'task', signal)
  if (entity.error !== undefined) return { ok: false, code: 'entity_unreadable', message: entity.error }
  const plan = taskStatusRequest(entity, status)
  if (plan.ok !== true) return plan
  const got = await runTaskboard(remote, sessionId, { op: 'get', id: plan.boardId })
  if (got.ok !== true) return got
  const boardTask = got.payload.task
  // TWO FACTS, TWO CODES. A TASK whose `boardId` is not on the board has no row to compare a
  // revision against, and blaming "no revision" sent the owner looking for a stale row that
  // was never there. The board answers `not_found` for that case now; this branch keeps a
  // server that still answers `{ok:true}` from reading as a revision problem.
  if (boardTask === null || typeof boardTask !== 'object') {
    return { ok: false, code: 'no_board_row', message: `the board has no row ${plan.boardId}, so the panel cannot change this status` }
  }
  if (!Number.isSafeInteger(boardTask.revision)) {
    return { ok: false, code: 'command_result_invalid', message: `the board row ${plan.boardId} carries no revision` }
  }
  const applied = await runTaskboard(remote, sessionId, {
    op: 'owner-status',
    id: plan.boardId,
    expectedRevision: boardTask.revision,
    status,
    ...(String(reason ?? '').trim() === '' ? {} : { reason: String(reason).trim().slice(0, 1000) }),
  })
  if (applied.ok !== true) return applied
  return { ok: true, payload: applied.payload, boardId: plan.boardId }
}

// ── THE OWNER'S HAND EDIT ───────────────────────────────────────────────────────────────
// The Edit tab writes ONLY through the state core: `/state` is the same command Remote the
// status control uses for `/taskboard`. The core is the single writer, so the revision, the
// journal and the projections stay consistent, and the entity records which fields the
// owner has taken over (`manualFields`), so a later mirror leaves them alone until the
// owner releases them. The panel still writes no file: pointing it at the workspace files
// would bypass the lock and let a mirror overwrite the edit on its next pass.
export const EDIT_STATUS_CHOICES = {
  req: ['proposed', 'open', 'accepted', 'done', 'rejected', 'dropped'],
  task: TASK_STATUS_CHOICES,
  test: ['unverified', 'verified', 'failing', 'stale'],
}
export const EDIT_FIELDS = {
  req: [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'status', label: 'Status', type: 'status' },
    { key: 'source', label: 'Source', type: 'select', options: ['agent', 'human'] },
    { key: 'criteria', label: 'Criteria', type: 'list', hint: 'One per line. Edits do not recompute the frozen criteria hash, which keeps saying what the source accepted.' },
    { key: 'reason', label: 'Reason', type: 'textarea', rows: 2, hint: 'The "why" the source gave (a deferral, a rejection, a correction).' },
    { key: 'body', label: 'Text', type: 'body', rows: 8, hint: 'The requirement text itself.' },
  ],
  task: [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'status', label: 'Status', type: 'status', hint: 'The board owns a task status: a value set here stays until you release it.' },
    { key: 'reqIds', label: 'Requirements', type: 'list', hint: 'REQ ids, one per line. The first becomes the task\'s primary requirement.' },
    { key: 'ownerRole', label: 'Owner role', type: 'text' },
    { key: 'role', label: 'Role', type: 'text' },
    { key: 'preset', label: 'Preset', type: 'text' },
    { key: 'scope', label: 'Scope', type: 'list', hint: 'One item per line.' },
    { key: 'nonScope', label: 'Non-scope', type: 'list', hint: 'One item per line.' },
    { key: 'acceptance', label: 'Acceptance', type: 'acceptance', hint: 'One per line. A line that keeps its exact wording keeps its done mark.' },
    { key: 'steps', label: 'Steps', type: 'list', hint: 'One per line; the plan and its progress are frozen together.' },
    { key: 'stepsDone', label: 'Steps done', type: 'number', hint: 'Leave empty to clear.' },
    { key: 'chore', label: 'Chore (no requirement)', type: 'bool' },
    { key: 'choreReason', label: 'Chore reason', type: 'text' },
    { key: 'reason', label: 'Blocked reason', type: 'text' },
    { key: 'resultSummary', label: 'Result summary', type: 'textarea', rows: 3 },
    { key: 'resultEvidence', label: 'Result evidence', type: 'list', hint: 'One per line.' },
    { key: 'resultArtifacts', label: 'Result artifacts', type: 'list', hint: 'One per line.' },
    { key: 'body', label: 'Objective', type: 'body', rows: 6, hint: 'The task text: what it is for.' },
  ],
  test: [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'status', label: 'Status', type: 'status' },
    { key: 'reqId', label: 'Requirement', type: 'text', hint: 'The REQ this test protects.' },
    { key: 'authorRole', label: 'Author role', type: 'text' },
    { key: 'testPath', label: 'Test path', type: 'text' },
    { key: 'command', label: 'Run command', type: 'text' },
    { key: 'evidenceRefs', label: 'Evidence refs', type: 'list', hint: 'One per line; the case library writes these when a run passes.' },
    { key: 'body', label: 'Description', type: 'body', rows: 6, hint: 'What the test proves.' },
  ],
}
/** Keys the core owns: shown read-only so the owner sees why they are not text boxes. */
export const EDIT_READONLY = ['id', 'revision', 'createdAt', 'updatedAt', 'analysisRef', 'boardId', 'caseId', 'criteriaHash', 'frozenHash', 'links', 'sessions', 'manualAt']

/** The form's initial values, one string per control, from the entity as read. */
export function initialDraft(entity, kind) {
  const fm = entity?.frontmatter ?? {}
  const draft = {}
  for (const field of EDIT_FIELDS[kind] ?? []) {
    if (field.type === 'body') draft[field.key] = String(entity?.body ?? '')
    else if (field.type === 'acceptance') draft[field.key] = (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => String(row?.text ?? row ?? '')).filter((text) => text !== '').join('\n')
    else if (field.type === 'list') draft[field.key] = listOf(fm[field.key]).join('\n')
    else if (field.type === 'number') draft[field.key] = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
    else if (field.type === 'bool') draft[field.key] = fm[field.key] === true
    else draft[field.key] = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
  }
  // A TASK may carry one `reqId` (older rows) or a `reqIds` batch: the form edits one list.
  if (kind === 'task') {
    draft.reqIds = [...new Set([...(fm.reqId === undefined || fm.reqId === '' ? [] : [String(fm.reqId)]), ...listOf(fm.reqIds)])].join('\n')
  }
  return draft
}

/**
 * What changed, as the core's patch. Only changed fields are sent, so a save cannot
 * silently take ownership of a field the owner did not touch. An acceptance line keeps its
 * done mark when its exact wording is unchanged; a new line starts not done.
 */
export function buildEditPatch(entity, kind, draft) {
  const fm = entity?.frontmatter ?? {}
  const patch = {}
  const acceptanceDone = new Map(
    (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => [String(row?.text ?? row ?? ''), row?.done === true]),
  )
  for (const field of EDIT_FIELDS[kind] ?? []) {
    const value = draft[field.key]
    if (field.type === 'list' || field.type === 'acceptance') {
      const lines = String(value ?? '').split('\n').map((line) => line.trim()).filter((line) => line !== '')
      const current = field.key === 'reqIds' && kind === 'task'
        ? [...new Set([...(fm.reqId === undefined || fm.reqId === '' ? [] : [String(fm.reqId)]), ...listOf(fm.reqIds)])]
        : listOf(fm[field.key])
      const next = field.type === 'acceptance' ? lines.map((text) => ({ text, done: acceptanceDone.get(text) === true })) : lines
      const currentRows = field.type === 'acceptance'
        ? (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => ({ text: String(row?.text ?? row ?? ''), done: row?.done === true }))
        : current
      if (JSON.stringify(next) !== JSON.stringify(currentRows)) patch[field.key] = next
    } else if (field.type === 'number') {
      const text = String(value ?? '').trim()
      const current = fm[field.key]
      if (text === '') {
        if (current !== undefined) patch[field.key] = null
      } else {
        const number = Number(text)
        if (Number.isSafeInteger(number) && number !== current) patch[field.key] = number
      }
    } else if (field.type === 'bool') {
      if (Boolean(value) !== (fm[field.key] === true)) patch[field.key] = Boolean(value)
    } else if (field.type === 'body') {
      if (String(value ?? '') !== String(entity?.body ?? '')) patch.body = String(value ?? '')
    } else {
      const text = field.key === 'title' ? String(value ?? '').trim() : String(value ?? '')
      const current = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
      if (text !== current) patch[field.key] = text
    }
  }
  // The requirement list is one value in two keys: the first becomes `reqId` so older
  // readers (and the board's single-requirement path) keep working.
  if (kind === 'task' && Array.isArray(patch.reqIds)) patch.reqId = patch.reqIds[0] ?? ''
  return patch
}

/** One `/state` reply: `{kind:'success'|'error', text}`, errors as `state: CODE; message`. */
export function parseStateReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the state command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the state command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^state:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the state command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the state command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the state command refused the change' }
  return { ok: true, payload }
}

export async function runStateCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the entity cannot be edited' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, `/state ${JSON.stringify(op)}`, [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseStateReply(result)
}

/**
 * Save a hand edit. `expectedRevision` is the revision of the file the form was built from;
 * a refusal keeps its code (`revision_conflict`, `status_invalid`, `field_not_editable`) so
 * the panel quotes the core instead of paraphrasing it.
 */
export async function editStateEntity(remote, sessionId, { id, kind, expectedRevision, patch, release }) {
  if (typeof id !== 'string' || id === '') return { ok: false, code: 'id_required', message: 'the edit has no entity id' }
  if (!Number.isInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: `the form has no revision for ${id}; close and reopen it` }
  const op = { op: 'edit', id, expectedRevision, ...(Object.keys(patch ?? {}).length === 0 ? {} : { patch }), ...(Array.isArray(release) && release.length > 0 ? { release } : {}) }
  return runStateCommand(remote, sessionId, op)
}

/** One /analysis reply: {kind:'success'|'error'}, errors as 'analysis: CODE; message'. */
export function parseAnalysisReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the analysis command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^analysis:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the analysis command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the analysis command refused the change' }
  return { ok: true, payload }
}

export async function runAnalysisCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a requirement cannot be edited' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, '/analysis ' + JSON.stringify(op), [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseAnalysisReply(result)
}

/** The intake operation the panel sends; the service owns the quote and authority rules. */
export function intakeDraftRequest({ initiative, text, quote, source }) {
  return { op: 'intake', action: 'draft', initiative, text, quote, ...(source === undefined ? {} : { source }) }
}

export function intakeConfirmRequest({ initiative, id, approval }) {
  return { op: 'intake', action: 'confirm', initiative, id, ...(approval === undefined ? {} : { approval }) }
}

export async function runAnalysisIntake(remote, sessionId, op) {
  return runAnalysisCommand(remote, sessionId, op)
}

/* THE OWNER'S OWN FORMS (manual-control MC-1..MC-4). The panel writes nothing itself:
   every form sends one command the services already own - /analysis for a requirement, an
   initiative or an accepted run, /test-cases for a case - and quotes the refusal code. */
export function parseCaseReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the case command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the case command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^test-cases:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the case command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the case command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the case command refused the change' }
  return { ok: true, payload }
}

export async function runCaseCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a case cannot be changed' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, '/test-cases ' + JSON.stringify(op), [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseCaseReply(result)
}

/** The requirement row a form creates: the record's own shape, status proposed. */
export function requirementRowOfDraft(draft, at) {
  const id = String(draft.id ?? '').trim()
  const texts = (Array.isArray(draft.criteria) ? draft.criteria : []).map((line) => String(line ?? '').trim()).filter((line) => line !== '')
  const document = String(draft.document ?? '').trim()
  const section = String(draft.section ?? '').trim()
  return {
    id,
    kind: 'FR',
    text: String(draft.text ?? '').trim(),
    acceptance: texts,
    criteria: texts.map((text, index) => ({ id: id + '-AC-' + String(index + 1), text })),
    status: 'proposed',
    tier: String(draft.tier ?? '').trim() || 'normal',
    capability: String(draft.capability ?? '').trim(),
    source: { by: 'owner', quote: String(draft.quote ?? '').trim(), ...(document === '' ? {} : { document: { path: document, section } }) },
  }
}

/** Create one requirement: an upsert whose requirements array keeps every stored row. */
export async function createRequirement(remote, sessionId, record, draft) {
  const rows = Array.isArray(record?.requirements) ? record.requirements : []
  const row = requirementRowOfDraft(draft)
  if (row.id === '') return { ok: false, code: 'id_required', message: 'a new requirement needs an id' }
  if (row.text === '') return { ok: false, code: 'text_required', message: 'a new requirement needs its text' }
  if (rows.some((entry) => String(entry?.id ?? '') === row.id)) return { ok: false, code: 'id_taken', message: 'this record already has ' + row.id }
  return editAnalysisRequirement(remote, sessionId, { initiative: record?.id, expectedRev: record?.rev, requirements: [...rows, row] })
}

/* Deleting a requirement: the record retires a requirement by status, never by dropping
   the row, so the plan and the journal keep the history. The owner confirms first, and
   the reason he types is stored with it. */
export async function retireRequirement(remote, sessionId, record, requirementId, reason) {
  const text = String(reason ?? '').trim()
  if (text === '') return { ok: false, code: 'reason_required', message: 'say why the requirement goes' }
  return editAnalysisRequirement(remote, sessionId, {
    initiative: record?.id,
    expectedRev: record?.rev,
    requirements: requirementsAfterEdit(record, requirementId, { status: 'withdrawn', reason: text, ownerQuote: text }),
  })
}

/* The owner's closing verbs (MC-4): the service's `decision` op, never an upsert. */
export async function decideRequirement(remote, sessionId, { initiative, expectedRev, requirementId, status, reason, ownerQuote, expiresAt }) {
  return runAnalysisCommand(remote, sessionId, {
    op: 'decision',
    initiative,
    expectedRev,
    requirementId,
    status,
    reason,
    ...(String(ownerQuote ?? '').trim() === '' ? {} : { ownerQuote: String(ownerQuote).trim() }),
    ...(status === 'deferred' && String(expiresAt ?? '').trim() !== '' ? { expiresAt: String(expiresAt).trim() } : {}),
  })
}

/** Deleting a requirement is the service's own remove verb, with a reason and a confirm. */
export async function removeRequirement(remote, sessionId, { initiative, expectedRev, requirementId, reason }) {
  return runAnalysisCommand(remote, sessionId, { op: 'requirement.remove', initiative, expectedRev, requirementId, reason, confirm: true })
}

/** One initiative from nothing: expectedRev 0 creates the record file. */
export async function createInitiative(remote, sessionId, draft) {
  const initiative = String(draft.initiative ?? '').trim()
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) return { ok: false, code: 'initiative_required', message: 'the initiative is its record file name: lowercase letters, digits and dashes' }
  const row = requirementRowOfDraft({ ...draft, id: String(draft.id ?? '').trim() || 'R-1' })
  if (row.text === '') return { ok: false, code: 'text_required', message: 'the first requirement needs its text' }
  return runAnalysisCommand(remote, sessionId, {
    op: 'upsert',
    initiative,
    expectedRev: 0,
    patch: { title: String(draft.title ?? '').trim() || initiative, businessOutcome: String(draft.outcome ?? '').trim() || row.text, requirements: [row] },
  })
}

/** A case is created and edited through the case library's own update op. */
export async function saveCase(remote, sessionId, draft) {
  const title = String(draft.title ?? '').trim()
  const requirement = String(draft.requirement ?? '').trim()
  const steps = (Array.isArray(draft.steps) ? draft.steps : String(draft.steps ?? '').split('\n')).map((line) => String(line).trim()).filter((line) => line !== '')
  const expected = String(draft.expected ?? '').trim()
  const command = String(draft.command ?? '').trim()
  if (title === '') return { ok: false, code: 'title_required', message: 'a case needs a title' }
  if (steps.length === 0) return { ok: false, code: 'steps_required', message: 'a case needs its steps' }
  if (expected === '') return { ok: false, code: 'expected_required', message: 'a case needs the expected outcome' }
  const id = String(draft.id ?? '').trim()
  // THE LIBRARY IS COMPARE-AND-SET: an update of a stored case needs the revision the panel
  // read, or the service refuses with missing required property "expectedRevision".
  const expectedRevision = Number(draft.expectedRevision)
  if (id !== '' && !Number.isSafeInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: 'the case record carries no revision; reopen the block and retry' }
  // ONLY WHAT case_update DECLARES: it refuses a key it does not write (CASE_FIELD_UNKNOWN),
  // so `kind` and `source` - the record's own defaults - are not sent from here.
  // THE HUMAN LAYER IS PART OF THE WRITE. case_update refuses a changed record whose stored
  // human layer is not re-stated (human_required), so the owner's words travel with the edit:
  // what the change is, why it is right, where it stands, and the sentence he typed.
  const quote = String(draft.quote ?? '').trim()
  const human = {
    what: 'Шаги, ожидание и команда проверки правятся из панели состояния.',
    why: expected.length > 0 ? expected.slice(0, 200) : 'Владелец уточняет проверку поведения.',
    status: quote === '' ? 'Сохранено владельцем из панели.' : 'Сохранено владельцем из панели: ' + quote.slice(0, 120),
    fromYou: quote === '' ? title : quote,
  }
  return runCaseCommand(remote, sessionId, {
    op: 'update',
    ...(id === '' ? {} : { id, expectedRevision }),
    title,
    ...(requirement === '' ? {} : { requirement }),
    steps,
    expected,
    ...(command === '' ? {} : { testPath: command, runCommand: command }),
    human,
  })
}

export async function removeCase(remote, sessionId, caseId) {
  const id = String(caseId ?? '').trim()
  if (id === '') return { ok: false, code: 'id_required', message: 'the case has no id' }
  return runCaseCommand(remote, sessionId, { op: 'remove', id })
}

/* ACCEPT (MC-4): the owner takes a measured run as the proof, or closes the requirement by
   a decision with a reason. Both go to the record's own op: the service owns what proven
   means, the panel only names the run and the words. */
/* There is no `accept` op: the record's write takes the run as a proofRun, and the service
   decides whether it may prove anything. taskId, caseId and runId are the run's own names. */
export async function acceptRequirementRun(remote, sessionId, { initiative, expectedRev, requirementId, taskId, caseId, runId }) {
  return runAnalysisCommand(remote, sessionId, {
    op: 'upsert',
    initiative,
    expectedRev,
    patch: {},
    proofRuns: [{ requirementId, taskId, caseId, runId }],
  })
}

/**
 * Start work from a requirement: one /taskboard create that links the task to the mirror
 * REQ and records the Analysis Record revision it was started from. The taskboard ignores
 * unknown fields, so the revision also travels in constraints where a reader can see it.
 */
export function taskStartRequest(row, form = {}) {
  const reqId = row?.reqId === null || row?.reqId === undefined ? '' : String(row.reqId)
  const title = String(form.title ?? '').trim() || String(row?.title ?? row?.id ?? '')
  const role = String(form.role ?? '').trim() || 'ORCHESTRATOR'
  const revision = row?.record?.rev
  return {
    op: 'create',
    task: {
      title,
      objective: String(row?.text ?? ''),
      role,
      priority: 'normal',
      verification: 'proof',
      ...(reqId === '' ? {} : { reqId, reqIds: [reqId] }),
      constraints: [String(row?.initiative ?? '') + '@rev:' + String(revision ?? '')],
      analysisId: String(row?.initiative ?? ''),
      analysisRev: Number.isInteger(revision) ? revision : null,
    },
  }
}

export async function startRequirementWork(remote, sessionId, row, form) {
  return runTaskboard(remote, sessionId, taskStartRequest(row, form))
}

/**
 * Save one requirement through the Analysis Record service (DEC-PANEL-1): the patch carries
 * the FULL requirements array because an analysis patch replaces the array, with only the
 * edited requirement changed. expectedRev is the revision the panel read; a refusal keeps
 * its code (revision_conflict, deferral_expires_required, owner_status_forbidden, ...).
 */
export async function editAnalysisRequirement(remote, sessionId, { initiative, expectedRev, requirements }) {
  if (typeof initiative !== 'string' || initiative === '') return { ok: false, code: 'initiative_required', message: 'the requirement has no initiative' }
  if (!Number.isInteger(expectedRev)) return { ok: false, code: 'revision_required', message: 'the record has no revision; re-read it and retry' }
  if (!Array.isArray(requirements)) return { ok: false, code: 'patch_required', message: 'the edit has no requirements to write' }
  return runAnalysisCommand(remote, sessionId, { op: 'upsert', initiative, expectedRev, patch: { requirements } })
}

/** The full requirements array after one requirement is changed; every other row is kept. */
export function requirementsAfterEdit(record, requirementId, changes) {
  const rows = Array.isArray(record?.requirements) ? record.requirements : []
  return rows.map((row) => (String(row?.id ?? '') === String(requirementId) ? { ...row, ...changes } : row))
}

/**
 * THE CRITERIA KEEP THEIR IDS. A criteria save maps the edited lines back onto the
 * requirement's own ids: a line whose text is unchanged keeps its id, a new or rewritten
 * line takes an unused id in the same style (PA-AC-4 after PA-AC-1..3, AC-4 after AC-1..3),
 * and the id of a line the owner removed is not handed to a new line. The next number is
 * one past the highest live id, so a gap left by a removed line is never filled again.
 */
export function criteriaWithStableIds(criteria, texts) {
  const kept = new Set()
  const rows = texts.map((text) => {
    const at = criteria.findIndex((criterion, index) => !kept.has(index) && String(criterion.text ?? '').trim() === text)
    if (at === -1) return null
    kept.add(at)
    return { id: String(criteria[at].id), text }
  })
  const used = new Set(criteria.map((criterion) => String(criterion.id)))
  let prefix = 'AC-'
  let width = 1
  const first = criteria.find((criterion) => /^(.*?\D)(\d+)$/.test(String(criterion.id)))
  if (first !== undefined) {
    prefix = /^(.*?\D)(\d+)$/.exec(String(first.id))[1]
    const suffixes = criteria
      .map((criterion) => String(criterion.id))
      .filter((id) => id.startsWith(prefix))
      .map((id) => id.slice(prefix.length))
      .filter((suffix) => /^\d+$/.test(suffix))
    width = suffixes.reduce((longest, suffix) => Math.max(longest, suffix.length), 1)
  }
  let next = criteria.reduce((max, criterion) => {
    const id = String(criterion.id)
    if (!id.startsWith(prefix)) return max
    const suffix = id.slice(prefix.length)
    return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max
  }, 0)
  for (let at = 0; at < rows.length; at += 1) {
    if (rows[at] !== null) continue
    let id
    do {
      next += 1
      id = prefix + String(next).padStart(width, '0')
    } while (used.has(id))
    used.add(id)
    rows[at] = { id, text: texts[at] }
  }
  return rows
}

/** True when two criterion lists do not name the same set of ids. */
export function criterionIdsChanged(before, after) {
  const left = new Set(before.map((criterion) => String(criterion.id)))
  const right = new Set(after.map((criterion) => String(criterion.id)))
  if (left.size !== right.size) return true
  for (const id of left) if (!right.has(id)) return true
  return false
}

/**
 * The change one owner action sends for a requirement, and the warning the owner must see.
 * A criteria edit returns the requirement to unverified by the store's own rule; the card
 * warns before the save, and the rule stays in the writer, not in the panel.
 */
export function requirementEditChanges(row, edit) {
  const raw = row?.raw ?? {}
  const kind = String(edit?.kind ?? '')
  const source = raw.source !== null && typeof raw.source === 'object' ? raw.source : undefined
  if (kind === 'text') {
    const text = String(edit.text ?? '').trim()
    if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
    return { ok: true, changes: { text } }
  }
  if (kind === 'combined') {
    // ONE SAVE FOR THE THREE FIELDS THE INLINE ROW EDITS. The criteria branch is reused so
    // stable ids and the unverified warning stay in one place; text and tier travel in the
    // same patch, so the caller makes one /analysis upsert.
    const text = String(edit.text ?? '').trim()
    if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
    const tier = String(edit.tier ?? '')
    if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'weight must be one of: must, normal, backlog' }
    const changes = { text, tier }
    if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
    let warning = null
    if (edit.criteria !== undefined) {
      const criteriaChange = requirementEditChanges(row, { kind: 'criteria', criteria: edit.criteria })
      if (criteriaChange.ok !== true) return criteriaChange
      Object.assign(changes, criteriaChange.changes)
      warning = criteriaChange.warning ?? null
    }
    return { ok: true, changes, ...(warning === null ? {} : { warning }) }
  }
  if (kind === 'criteria') {
    const texts = (Array.isArray(edit.criteria) ? edit.criteria : []).map((entry) => String(entry)).map((entry) => entry.trim()).filter((entry) => entry !== '')
    if (texts.length === 0) return { ok: false, code: 'criteria_required', message: 'a requirement without acceptance criteria cannot be verified' }
    const before = (Array.isArray(row?.criteria) ? row.criteria : []).map((criterion) => ({ id: String(criterion.id), text: String(criterion.text ?? '') }))
    // The record keeps its own shape: explicit criteria travel with ids, a legacy acceptance
    // list travels as texts and the store numbers it by position.
    const explicit = Array.isArray(raw.criteria)
    const next = explicit
      ? criteriaWithStableIds(before, texts)
      : texts.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
    const warning = row.status === 'proven'
      ? 'Saving the criteria returns this requirement to unverified: the old proof covered the old set.'
      : criterionIdsChanged(before, next)
        ? 'Saving the criteria changes the criterion ids: the requirement returns to unverified and the old proof no longer covers the new set.'
        : null
    const changes = explicit ? { criteria: next, criteriaHash: undefined } : { acceptance: texts, criteriaHash: undefined }
    return { ok: true, changes, ...(warning === null ? {} : { warning }) }
  }
  if (kind === 'tier') {
    const tier = String(edit.tier ?? '')
    if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'the weight is one of must, normal, backlog' }
    const changes = { tier }
    if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
    return { ok: true, changes }
  }
  if (kind === 'defer') {
    const reason = String(edit.reason ?? '').trim()
    const quote = String(edit.quote ?? '').trim()
    const date = String(edit.expiresAt ?? '').trim()
    if (reason === '') return { ok: false, code: 'deferral_reason_required', message: 'a deferral needs the reason it cannot be verified now' }
    if (quote === '') return { ok: false, code: 'deferral_owner_quote_required', message: "a deferral needs the owner's own words" }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, code: 'deferral_expires_required', message: 'a deferral needs a date (UTC)' }
    return {
      ok: true,
      changes: {
        status: 'deferred',
        reason,
        expiresAt: date + 'T23:59:59.000Z',
        ownerQuote: quote,
        source: { ...(source ?? {}), by: 'owner', quote },
      },
    }
  }
  if (kind === 'withdraw') {
    const quote = String(edit.quote ?? '').trim()
    if (quote === '') return { ok: false, code: 'withdrawal_owner_only', message: "a withdrawal needs the owner's quote" }
    return { ok: true, changes: { status: 'withdrawn', ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
  }
  if (kind === 'supersede') {
    const quote = String(edit.quote ?? '').trim()
    const replacement = String(edit.replacement ?? '').trim()
    if (quote === '') return { ok: false, code: 'supersession_owner_required', message: "a replacement needs the owner's quote" }
    if (replacement === '' || replacement === row.id) return { ok: false, code: 'supersession_owner_required', message: 'a replacement must name the requirement that replaces this one' }
    const known = (Array.isArray(row.record?.requirements) ? row.record.requirements : []).some((entry) => String(entry?.id ?? '') === replacement)
    if (!known) return { ok: false, code: 'supersession_owner_required', message: 'the replacing requirement ' + replacement + ' is not in this record' }
    return { ok: true, changes: { status: 'superseded', by: replacement, ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
  }
  return { ok: false, code: 'edit_unknown', message: 'the panel does not know this edit' }
}
/**
 * Elapsed time, not a wall clock: a board is read to see what is fresh, and
 * `2026-11-18 18:20` makes the reader do the subtraction. The full timestamp stays in the
 * cell's title, so nothing is lost. Russian units because the owner reads this UI.
 */
export function relativeLabel(value, nowMs = Date.now()) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return '—'
  const delta = nowMs - time
  const abs = Math.abs(delta)
  if (abs < 45_000) return 'now'
  if (abs < 3_600_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 60_000))} min ${delta < 0 ? '' : 'ago'}`.trim()
  if (abs < 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 3_600_000))} h ${delta < 0 ? '' : 'ago'}`.trim()
  if (abs < 30 * 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 86_400_000))} d ${delta < 0 ? '' : 'ago'}`.trim()
  try {
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(new Date(time))
  } catch {
    return new Date(time).toISOString().slice(0, 10)
  }
}

/**
 * HOW LONG A RUN HAS BEEN GOING, as a duration: "12 min" is the answer to the owner's
 * question ("is it working, and how long?"), while "12 min ago" makes the reader subtract.
 */
export function durationLabel(value, nowMs = Date.now()) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return ''
  const abs = Math.max(0, nowMs - time)
  if (abs < 45_000) return '<1 min'
  if (abs < 3_600_000) return `${Math.max(1, Math.round(abs / 60_000))} min`
  if (abs < 86_400_000) return `${Math.max(1, Math.round(abs / 3_600_000))} h`
  return `${Math.max(1, Math.round(abs / 86_400_000))} d`
}

/** Kept for callers that want the wall clock; the list and the drawer use relativeLabel. */
export function updatedLabel(value) {
  const text = String(value ?? '')
  return text === '' ? '—' : text.replace('T', ' ').slice(0, 16)
}

/**
 * The sessions a TASK recorded, with the live state folded in. The register stores the
 * status at write time; the session snapshot knows whether the child runs NOW, so a
 * running child wins and a finished one keeps its recorded word. Read-only.
 */
export function taskSessions(frontmatter, sessionsById, runs = {}) {
  const rows = Array.isArray(frontmatter?.sessions) ? frontmatter.sessions : []
  const out = []
  const seen = new Set()
  for (const row of rows) {
    if (row === null || typeof row !== 'object' || typeof row.sessionId !== 'string' || row.sessionId === '') continue
    if (seen.has(row.sessionId)) continue
    seen.add(row.sessionId)
    const live = sessionsById?.[row.sessionId]
    // THE MODEL ROUTE COMES FROM THE SESSION, NOT FROM THE TASK. The ledger stores the role;
    // the session projection stores the provider and the model its steps actually use, so a
    // board can say which model a role runs on without asking the owner to open the drawer.
    // A session that has not made a step yet carries `next` only; lastUsed wins when present.
    const selection = live?.projectionValues?.modelSelection ?? null
    const chosen = selection?.lastUsed ?? selection?.next ?? null
    // A CLOSED TASK CANNOT BE WORKING. The session may still be listed (history) and may
    // even be running for a DIFFERENT task after a reuse; echoing `running` here would show
    // activity on review/done/cancelled rows. Only `active` owns live work now.
    const liveAllowed = frontmatter?.status === 'active'
    const running = liveAllowed && live?.running === true
    const recorded = typeof row.status === 'string' && row.status !== '' ? row.status : ''
    out.push({
      sessionId: row.sessionId,
      label: typeof row.label === 'string' && row.label !== '' ? row.label : (typeof live?.title === 'string' && live.title !== '' ? live.title : row.sessionId),
      role: typeof row.role === 'string' ? row.role : '',
      model: typeof chosen?.model === 'string' ? chosen.model : '',
      provider: typeof chosen?.provider === 'string' ? chosen.provider : '',
      // LIVE MEANS RUNNING OR NOT. The ledger writes `active` when a child is linked and
      // only settles it later, so echoing that status as "active" next to "running" made
      // two different states look alike. The recorded word stays as the tooltip history.
      status: running ? 'running' : 'idle',
      recorded,
      running,
      // THE RUN ON THIS TASK, keyed by session id (OV-4). It comes from the board, which
      // writes startedAt when the child LINKED here: a reused role session carries the start
      // of this run, not the age of the session. Absent when the board reports no run, so a
      // row without one carries exactly the fields it always did.
      ...(runs?.[row.sessionId] === undefined || runs?.[row.sessionId] === null ? {} : { run: runs[row.sessionId] }),
    })
  }
  return out
}
/** Trimmed non-empty strings from a frontmatter list; anything else yields `[]`. */
export function listOf(value) {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter((item) => item !== '') : []
}

/* ---------- read + parse helpers (read-only) ---------- */

export function isMissing(error) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase()
  return text.includes('not-found') || text.includes('not found') || text.includes('no such file') || text.includes('enoent') || text.includes('no entry at')
}

export function errorText(error) {
  if (error === null || error === undefined) return 'unknown error'
  return String(error.message ?? error.code ?? error)
}

export async function readText(remote, sessionId, path, signal) {
  if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.read !== 'function') {
    return { ok: false, code: 'workspace_files_unavailable', message: 'This build has no workspaceFiles read API.' }
  }
  let offset = 1
  let text = ''
  let complete = false
  for (let page = 0; page < 60; page += 1) {
    let result
    try {
      // 5000 is the gateway's maximum page; the index is kept under it so a read is one trip.
      result = await remote.workspaceFiles.read(sessionId, path, { offset, limit: 5000 }, signal)
    } catch (error) {
      return { ok: false, code: 'read_failed', message: errorText(error) }
    }
    if (result?.ok !== true) return { ok: false, code: result?.error?.code ?? 'read_failed', message: errorText(result?.error), missing: isMissing(result?.error) }
    const value = result.value
    if (value === null || value === undefined) return { ok: false, code: 'read_failed', message: `${path}: read returned no value` }
    text += value.text
    if (value.eof) {
      complete = true
      break
    }
    if (value.lines === 0) return { ok: false, code: 'read_too_large', message: `${path}: the read did not reach EOF` }
    offset = value.offset + value.lines
    text += '\n'
  }
  if (!complete) return { ok: false, code: 'read_too_large', message: `${path}: more than 60 pages` }
  return { ok: true, text }
}

export async function readJson(remote, sessionId, path, signal) {
  const read = await readText(remote, sessionId, path, signal)
  if (read.ok !== true) return read
  if (read.text.trim() === '') return { ok: false, code: 'empty_file', message: `${path} is empty` }
  try {
    return { ok: true, value: JSON.parse(read.text), text: read.text }
  } catch (error) {
    return { ok: false, code: 'invalid_json', message: `${path}: ${errorText(error)}` }
  }
}

export function unquoteScalar(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed === 'null' || trimmed === '~') return null
  // The state writer emits a number unquoted and quotes a numeric STRING, so a bare
  // number here is a number (stepsDone, revision) and never a lost title.
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
  if (/^-?\d+\.\d+$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

/**
 * Split an inline list on commas OUTSIDE a JSON string. The state writer quotes an item
 * that would not read back as itself, so an item may contain a comma or a bracket; a
 * backslash escapes only inside a double-quoted string, and an apostrophe is literal.
 */
export function splitInlineList(value) {
  const out = []
  let current = ''
  let quoted = false
  let escaped = false
  for (const character of String(value)) {
    if (escaped) {
      current += character
      escaped = false
    } else if (quoted && character === '\\') {
      current += character
      escaped = true
    } else if (character === '"') {
      quoted = !quoted
      current += character
    } else if (character === ',' && !quoted) {
      out.push(current)
      current = ''
    } else {
      current += character
    }
  }
  if (current.trim() !== '') out.push(current)
  return out.map(unquoteScalar)
}

/** The state entity format is line-based (lib/format.mjs); this reads only its subset. */
export function parseEntityText(text) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  if (lines[0] !== '---') return { frontmatter: {}, body: normalized }
  const close = lines.indexOf('---', 1)
  if (close < 0) return { frontmatter: {}, body: normalized }
  const frontmatter = {}
  let currentList = null
  let currentMap = null
  for (let index = 1; index < close; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const top = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (top !== null) {
      const key = top[1]
      const value = top[2]
      currentList = null
      currentMap = null
      if (value.trim() === '') {
        let next = ''
        for (let probe = index + 1; probe < close; probe += 1) {
          if (lines[probe].trim() === '') continue
          next = lines[probe]
          break
        }
        if (/^\s{2}[A-Za-z][\w-]*:\s/.test(next)) {
          frontmatter[key] = {}
          currentMap = frontmatter[key]
        } else {
          frontmatter[key] = []
          currentList = frontmatter[key]
        }
        continue
      }
      if (value.trim().startsWith('[') && value.trim().endsWith(']')) {
        frontmatter[key] = splitInlineList(value.trim().slice(1, -1).trim())
        continue
      }
      frontmatter[key] = unquoteScalar(value)
      continue
    }
    const item = /^\s{2}-\s*(.*)$/.exec(line)
    if (item !== null && currentList !== null) {
      const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(item[1])
      if (pair !== null) currentList.push({ [pair[1]]: unquoteScalar(pair[2]) })
      else currentList.push(unquoteScalar(item[1]))
      continue
    }
    const nested = /^\s{2,4}([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (nested !== null && currentMap !== null) currentMap[nested[1]] = unquoteScalar(nested[2])
    // A LIST OF MAPS (acceptance `- text:` + `done:`, sessions `- sessionId:` + `role:`):
    // the later fields belong to the entry the `- ` line opened, not to the enclosing map.
    else if (nested !== null && currentList !== null && currentList.length > 0) {
      const last = currentList[currentList.length - 1]
      if (last !== null && typeof last === 'object' && !Array.isArray(last)) last[nested[1]] = unquoteScalar(nested[2])
    }
  }
  const body = lines.slice(close + 1).join('\n').replace(/^\n+/, '').replace(/\n+$/, '')
  return { frontmatter, body }
}

/* ---------- data loading ---------- */

export function validateIndex(index) {
  if (index === null || typeof index !== 'object' || Array.isArray(index)) return 'index.json is not an object'
  if (index.schemaVersion !== 1) return `unsupported index schemaVersion ${String(index.schemaVersion)}; this panel reads version 1`
  for (const key of ['reqs', 'tasks', 'tests', 'decisions']) {
    if (!Array.isArray(index[key])) return `index.json has no ${key} array`
  }
  if (index.reqs.some((row) => typeof row?.id !== 'string')) return 'index.json has a REQ row without an id'
  return null
}

/**
 * The counters projection the badge is willing to draw. A missing file is the OLD BUILD and
 * the caller falls back to one index read; a broken or older-schema file is "not measured",
 * never a zero.
 *
 * @returns {string|null} the first problem, or null when the projection is complete.
 */
export function validateCounters(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'counters.json is not an object'
  if (value.schemaVersion !== 1) return `unsupported counters schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
  if (value.tasks === null || typeof value.tasks !== 'object') return 'counters.json has no task counters'
  if (!Number.isInteger(value.tasks.unfinished) || !Number.isInteger(value.tasks.active)) return 'counters.json has no unfinished/active task count'
  if (value.requirements === null || typeof value.requirements !== 'object') return 'counters.json has no requirement counters'
  for (const key of ['unverified', 'proven', 'violated', 'deferred']) {
    if (!Number.isInteger(value.requirements[key])) return `counters.json has no ${key} requirement count`
  }
  if (!(value.debt === null || (typeof value.debt === 'object' && Number.isInteger(value.debt.count)))) return 'counters.json has no debt answer'
  if (!(value.drift === null || typeof value.drift === 'object')) return 'counters.json has no drift answer'
  if (!Number.isInteger(value.lastSeq)) return 'counters.json has no lastSeq'
  return null
}

/** The badge's numbers from the counters projection: one small file, no index read. */
export function badgeCountsOfCounters(value) {
  return {
    phase: 'ready',
    source: 'counters',
    unfinished: value.tasks.unfinished,
    active: value.tasks.active,
    debt: value.debt !== null && typeof value.debt === 'object' && Number.isInteger(value.debt.count) ? value.debt.count : null,
  }
}

/** The same numbers from a full index.json: the old build's ONE read, never a poll. */
export function badgeCountsOfIndex(index) {
  const next = taskCounts(index.tasks)
  return {
    phase: 'ready',
    source: 'index',
    unfinished: next.unfinished,
    active: next.active,
    debt: index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count) ? index.debt.count : null,
  }
}

/**
 * The coverage projection the panel is willing to draw. A missing, syntactically broken or
 * structurally incomplete document is UNAVAILABLE, never an empty matrix: the caller shows
 * that word instead of "no cases". The optional analysis records let the panel check that
 * every (initiative, requirementId) pair of the current records has its row.
 *
 * @returns {string|null} the first problem, or null when the projection is complete.
 */
export function validateCoverage(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'coverage.json is not an object'
  if (value.schemaVersion !== 1) return `unsupported coverage schemaVersion ${String(value.schemaVersion)}`
  if (value.complete !== true) return 'coverage.json is marked incomplete'
  if (value.inputs === null || typeof value.inputs !== 'object' || Array.isArray(value.inputs)) return 'coverage.json has no input digests'
  for (const key of ['analysis', 'cases', 'mirrors']) {
    if (typeof value.inputs[key] !== 'string' || value.inputs[key] === '') return `coverage.json input ${key} is empty`
  }
  for (const key of ['requirements', 'rows', 'unresolved']) {
    if (!Array.isArray(value[key])) return `coverage.json has no ${key} array`
  }
  const pairKey = (initiative, requirementId) => String(initiative) + '#' + String(requirementId)
  const declared = new Set()
  for (const row of value.requirements) {
    if (row === null || typeof row !== 'object' || typeof row.initiative !== 'string' || typeof row.requirementId !== 'string') return 'coverage.json has a requirement row without a pair'
    declared.add(pairKey(row.initiative, row.requirementId))
  }
  const covered = new Set()
  for (const row of value.rows) {
    if (row === null || typeof row !== 'object') return 'coverage.json has a row that is not an object'
    for (const field of ['initiative', 'requirementId', 'state']) {
      if (typeof row[field] !== 'string' || row[field] === '') return `coverage.json has a row without ${field}`
    }
    for (const field of ['case', 'run', 'runState', 'fingerprint', 'reason']) {
      if (typeof row[field] !== 'string') return `coverage.json has a row without ${field}`
    }
    covered.add(pairKey(row.initiative, row.requirementId))
  }
  for (const key of declared) if (!covered.has(key)) return `coverage.json is incomplete: no row for ${key}`
  for (const row of value.unresolved) {
    if (row === null || typeof row !== 'object' || typeof row.case !== 'string' || row.case === '' || typeof row.reason !== 'string' || row.reason === '') return 'coverage.json has an unresolved row without a case and a reason'
  }
  // Completeness is decided from the projection alone: every requirement the projection
  // declares must have its row. The panel does not reconstruct links or re-read the
  // analysis records here, so a concurrent analysis write cannot pin an old pair list and
  // turn a good matrix into a false "unavailable".
  return null
}

/**
 * The machine plan the panel is willing to draw. A missing, syntactically broken, older
 * schema or incomplete document is UNAVAILABLE, never an empty plan: the screen names the
 * reason and points at plan.md. The panel checks the shape the screen draws and the one rule
 * it must not silently accept - a requirement listed twice.
 *
 * @returns {string|null} the first problem, or null when the plan is complete.
 */
export function validatePlan(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'plan.json is not an object'
  if (value.schemaVersion !== 1) return `unsupported plan schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
  if (value.complete !== true) {
    const problems = Array.isArray(value.problems) ? value.problems.map(String).filter((problem) => problem !== '') : []
    return 'plan.json is marked incomplete' + (problems.length === 0 ? '' : ': ' + problems.join('; '))
  }
  if (value.counts === null || typeof value.counts !== 'object' || Array.isArray(value.counts)) return 'plan.json has no counters'
  if (!Array.isArray(value.initiatives)) return 'plan.json has no initiatives array'
  for (const key of ['openTasks', 'decisions', 'drafts', 'archived']) {
    if (!Array.isArray(value[key])) return `plan.json has no ${key} array`
  }
  for (const initiative of value.initiatives) {
    if (initiative === null || typeof initiative !== 'object' || typeof initiative.id !== 'string' || initiative.id === '') return 'plan.json has an initiative without an id'
    if (typeof initiative.title !== 'string') return `plan.json initiative ${initiative.id} has no title`
    if (!Array.isArray(initiative.groups)) return `plan.json initiative ${initiative.id} has no groups`
    const listed = new Set()
    for (const group of initiative.groups) {
      if (group === null || typeof group !== 'object' || typeof group.id !== 'string' || group.id === '') return `plan.json initiative ${initiative.id} has a group without an id`
      if (typeof group.label !== 'string' || group.label === '') return `plan.json initiative ${initiative.id} has a group without a label`
      if (!Array.isArray(group.requirements)) return `plan.json initiative ${initiative.id} group ${group.id} has no requirements`
      for (const requirement of group.requirements) {
        if (requirement === null || typeof requirement !== 'object' || typeof requirement.id !== 'string' || requirement.id === '') return `plan.json initiative ${initiative.id} has a requirement without an id`
        // ONE REQUIREMENT, ONE GROUP. A row listed twice is the duplicate the core's rule
        // removed; the panel refuses to draw such a file instead of showing it twice.
        if (listed.has(requirement.id)) return `plan.json initiative ${initiative.id} lists ${requirement.id} twice`
        listed.add(requirement.id)
        if (typeof requirement.title !== 'string' || typeof requirement.status !== 'string') return `plan.json requirement ${initiative.id}#${requirement.id} has no title or status`
        if (requirement.debt !== null && requirement.debt !== true && requirement.debt !== false) return `plan.json requirement ${initiative.id}#${requirement.id} has no debt answer`
      }
    }
    if (!Array.isArray(initiative.openTasks)) return `plan.json initiative ${initiative.id} has no openTasks array`
  }
  return null
}

export async function loadAnalysis(remote, sessionId, signal) {
  if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.list !== 'function') {
    return { records: [], error: 'The workspaceFiles listing API is unavailable.' }
  }
  let listing
  try {
    listing = await remote.workspaceFiles.list(sessionId, ANALYSIS_DIR, signal)
  } catch (error) {
    return { records: [], error: errorText(error) }
  }
  if (listing?.ok !== true) {
    if (isMissing(listing?.error)) return { records: [], error: null, note: 'no docs/analysis directory' }
    return { records: [], error: errorText(listing?.error) }
  }
  const entries = Array.isArray(listing.value?.entries) ? listing.value.entries : []
  const files = entries.filter((entry) => entry.type === 'file' && String(entry.name).endsWith('.json')).slice(0, 40)
  // ONE BATCH, NOT ONE FILE AT A TIME. Each record is a separate read of the workspace
  // files API; awaited in a loop, the requirements screen waited for the sum of the record
  // count's round trips. They are independent reads, so they run together and the screen
  // waits for one round trip; the order of the records is the listing order, as before.
  const reads = await Promise.all(files.map((file) => readJson(remote, sessionId, `${ANALYSIS_DIR}/${file.name}`, signal)))
  const records = reads
    .filter((read) => read.ok === true && read.value !== null && typeof read.value === 'object' && !Array.isArray(read.value))
    .map((read) => read.value)
  return { records, error: null, truncated: listing.value?.truncated === true, count: files.length }
}

/**
 * Keep the entity files already read when the workspace object is replaced (the cached
 * paint, the fresh read, a reload after a save). The drawer for an open entity would
 * otherwise lose its frontmatter and body, blanking the Edit form exactly when the owner is
 * looking at it. An entity is an immutable snapshot per read, so keeping the loaded one is
 * safe; re-opening the card re-reads it.
 */
export function withLoadedEntities(previous, next) {
  if (next?.phase !== 'ready' && next?.phase !== 'refreshing' && next?.phase !== 'loading') return next
  const merged = { ...next }
  // THE ANALYSIS RECORDS START WITH THE INDEX, so the index result must not drop the
  // records that finished first. They are the same records, from the same files.
  if (previous?.analysisLoaded === true && previous.analysisSession === next?.sessionId) {
    merged.analysis = Array.isArray(previous.analysis) ? previous.analysis : []
    merged.analysisLoaded = true
    merged.analysisError = previous.analysisError ?? null
    merged.analysisSession = previous.analysisSession
  }
  if (previous?.entities instanceof Map && previous.entities.size > 0) {
    merged.entities = new Map([...previous.entities, ...(next.entities ?? new Map())])
  }
  return merged
}

export async function loadWorkspace(remote, sessionId, signal) {
  const indexRead = await readJson(remote, sessionId, INDEX_PATH, signal)
  if (indexRead.ok !== true) {
    if (indexRead.missing === true) return { phase: 'empty', reason: 'missing-index' }
    return { phase: 'error', code: indexRead.code ?? 'index_unreadable', message: indexRead.message ?? 'index.json could not be read' }
  }
  const invalid = validateIndex(indexRead.value)
  if (invalid !== null) return { phase: 'error', code: 'projections_invalid', message: invalid }
  const index = indexRead.value
  const { workspace, legacy } = workspaceFromIndex(index)
  // A LEGACY index (written before the rows carried titles) still has to read as text:
  // the rows without a title are filled from their entity files, and only those. A current
  // index never enters this branch, so the fast path keeps its single read.
  // AN ALL-LEGACY INDEX IS NOT PATCHED BY READING 400+ FILES: that is the old several-second
  // open the owner complained about, and the titles come back the moment the state core
  // regenerates the projection. It is named instead, so the wait is one read, not 449.
  const rowCount = index.reqs.length + index.tasks.length + index.tests.length + index.decisions.length
  if (legacy.length > 0 && legacy.length < rowCount) {
    await Promise.all(legacy.map(async ({ kind, id }) => {
      const path = `state/${KIND_DIR[kind]}/${id}.md`
      const read = await readText(remote, sessionId, path, signal)
      if (read.ok !== true) return
      const parsed = parseEntityText(read.text)
      workspace.entities.set(id, { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body })
    }))
  } else if (legacy.length > 0) {
    workspace.issues.push('index.json carries no titles (old projection); regenerate state/views to restore titles')
  }
  // THE ROW'S RUN COMES FROM THE BOARD (OV-4). state/views carries no child start, and a
  // session's own age is the wrong fact for a reused role: the taskboard writes startedAt
  // when the child LINKED to this task. One small read, taken on load and on Refresh only -
  // the window stays static, and a failed read leaves the row on its updated time.
  const runs = {}
  const boardRuns = await runTaskboard(remote, sessionId, { op: 'runs' })
  if (boardRuns.ok === true) {
    const rows = boardRuns.payload?.runs
    for (const [sessionId, run] of Object.entries(rows !== null && typeof rows === 'object' ? rows : {})) {
      if (run === null || typeof run !== 'object') continue
      if (run.state !== 'working' && run.state !== 'waiting') continue
      runs[sessionId] = run
    }
  }
  return { ...workspace, runs, sessionId }
}

/**
 * The panel state of one index: the list fields are drawn from the rows, and the entity
 * map is a lookup over those same rows. Building it from a CACHED index lets the next open
 * paint before the network answers (stale-while-revalidate).
 */
export function workspaceFromIndex(index) {
  const entities = new Map()
  const legacy = []
  const track = (kind, row) => {
    if (row === null || typeof row !== 'object' || typeof row.id !== 'string') return
    entities.set(row.id, {
      kind,
      id: row.id,
      path: `state/${KIND_DIR[kind]}/${row.id}.md`,
      frontmatter: { ...row, id: row.id, kind, title: typeof row.title === 'string' && row.title !== '' ? row.title : row.id },
      body: undefined,
    })
    if (typeof row.title !== 'string' || row.title === '') legacy.push({ kind, id: row.id })
  }
  for (const row of index.reqs) track('req', row)
  for (const row of index.tasks) track('task', row)
  for (const row of index.tests) track('test', row)
  for (const row of index.decisions) track('decision', row)
  return { workspace: { phase: 'ready', index, entities, analysis: [], analysisLoaded: false, issues: [], runs: {} }, legacy }
}

export const INDEX_CACHE_PREFIX = 'dsh:project-state-panel:index:'
export function readCachedIndex(sessionId) {
  try {
    const text = sessionStorage.getItem(INDEX_CACHE_PREFIX + sessionId)
    if (typeof text !== 'string' || text === '') return null
    const index = JSON.parse(text)
    return validateIndex(index) === null ? index : null
  } catch {
    return null
  }
}
export function writeCachedIndex(sessionId, index) {
  try {
    sessionStorage.setItem(INDEX_CACHE_PREFIX + sessionId, JSON.stringify(index))
  } catch {
    /* private mode or quota: the cache is an optimisation, never a requirement */
  }
}

/** Fetch one entity file for the drawer body; the index already drew its card. */
export async function loadEntity(remote, sessionId, id, kind, signal) {
  const path = `state/${KIND_DIR[kind]}/${id}.md`
  const read = await readText(remote, sessionId, path, signal)
  if (read.ok !== true) return { error: read.message ?? read.code ?? 'unreadable' }
  const parsed = parseEntityText(read.text)
  return { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body }
}


/* ---------- cross-links ---------- */

export function kindOfId(id) {
  const text = String(id ?? '')
  if (text.startsWith('REQ-')) return 'req'
  if (text.startsWith('TASK-')) return 'task'
  if (text.startsWith('TEST-')) return 'test'
  if (text.startsWith('DEC-')) return 'decision'
  return 'evidence'
}

export function buildAnalysisLinks(analysis, entities) {
  const reqByAnalysisKey = new Map()
  for (const entity of entities.values()) {
    if (entity.kind !== 'req') continue
    const ref = entity.frontmatter?.analysisRef
    if (ref === null || typeof ref !== 'object') continue
    reqByAnalysisKey.set(`${String(ref.initiative ?? '')}#${String(ref.requirementId ?? '')}`, entity.id)
  }
  const componentReqs = new Map()
  for (const record of analysis?.records ?? []) {
    const recordId = String(record?.id ?? '')
    const trace = Array.isArray(record?.trace) ? record.trace : []
    for (const row of trace) {
      if (row === null || typeof row !== 'object') continue
      const componentId = String(row.componentId ?? '')
      if (componentId === '') continue
      const reqId = reqByAnalysisKey.get(`${recordId}#${String(row.requirementId ?? '')}`)
      if (reqId === undefined) continue
      if (!componentReqs.has(componentId)) componentReqs.set(componentId, new Set())
      componentReqs.get(componentId).add(reqId)
    }
  }
  return { componentReqs, reqByAnalysisKey }
}

export function requirementsForNode(node, links) {
  if (node === null || node === undefined || links === null || links === undefined) return []
  const ids = new Set()
  const nodeId = String(node.id ?? '')
  const suffix = nodeId.includes('.') ? nodeId.slice(nodeId.lastIndexOf('.') + 1) : nodeId
  for (const componentId of [nodeId, suffix]) {
    const set = links.componentReqs.get(componentId)
    if (set !== undefined) for (const id of set) ids.add(id)
  }
  for (const [componentId, set] of links.componentReqs) {
    if (nodeId.endsWith(`.${componentId}`)) for (const id of set) ids.add(id)
  }
  return [...ids].sort()
}



/* ---------- the analysis record as the requirement model (DEC-PANEL-1) ---------- */

/**
 * The requirement statuses the Analysis Record owns, and the words the owner reads. The
 * record's identifiers are English; the panel does not translate them into a second
 * vocabulary (the owner's decision on labels), it capitalises the one name.
 */
export const REQUIREMENT_STATUSES = ['unverified', 'proven', 'violated', 'deferred', 'withdrawn', 'superseded']
export const REQUIREMENT_STATUS_WORD = {
  unverified: 'Unverified', planned: 'Unverified', proven: 'Proven', violated: 'Violated',
  deferred: 'Deferred', withdrawn: 'Withdrawn', superseded: 'Superseded', rejected: 'Rejected',
}
export const REQUIREMENT_TIER_WORD = { must: 'Must', normal: 'Normal', backlog: 'Backlog' }
// THE OWNER READS RUSSIAN. The record keeps the English identifiers; only the words the
// Requirements and Plan screens draw are translated here, so the other modes keep their own
// vocabulary until their own task translates them.
export const REQUIREMENT_STATUS_RU = {
  unverified: 'unverified', planned: 'unverified', proven: 'proven', violated: 'violated',
  deferred: 'deferred', withdrawn: 'withdrawn', superseded: 'superseded', rejected: 'rejected',
}
export const REQUIREMENT_TIER_RU = { must: 'must', normal: 'normal', backlog: 'backlog' }
export const REQUIREMENT_LEGEND = [
  { status: 'unverified', meaning: 'No accepted proof yet. In debt unless it is backlog.' },
  { status: 'proven', meaning: 'One accepted run covers every criterion. Not debt.' },
  { status: 'violated', meaning: 'A measured run failed a live criterion. In debt.' },
  { status: 'deferred', meaning: 'The owner parked it until a UTC date with a quote. In debt only after that date.' },
  { status: 'withdrawn', meaning: 'The owner withdrew it with a quote. Not debt.' },
  { status: 'superseded', meaning: 'Another requirement replaced it. Not debt.' },
]

export function requirementStatusOf(raw) {
  const status = String(raw?.status ?? 'unverified')
  return status === 'planned' ? 'unverified' : status
}

export function requirementStatusWord(status) {
  const key = String(status ?? '')
  if (key === '') return 'Unknown'
  return REQUIREMENT_STATUS_WORD[key] ?? key
}

export function requirementTierWord(tier) {
  const key = String(tier ?? '') === '' ? 'normal' : String(tier)
  return REQUIREMENT_TIER_WORD[key] ?? key
}

export function requirementStatusRu(status) {
  const key = String(status ?? '')
  return REQUIREMENT_STATUS_RU[key] ?? (key === '' ? 'unknown' : key)
}

export function requirementTierRu(tier) {
  const key = String(tier ?? '') === '' ? 'normal' : String(tier)
  return REQUIREMENT_TIER_RU[key] ?? key
}

/** Dates on the two owner screens: English month names, identifiers untouched. */
export function dateRu(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'date not recorded'
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(time))
  } catch {
    return new Date(time).toISOString().slice(0, 10)
  }
}

/** The same date with the time, for the last run and the recorded evidence. */
export function dateTimeRu(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'time not recorded'
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(time))
  } catch {
    return new Date(time).toISOString().slice(0, 16).replace('T', ' ')
  }
}

/** The criteria with stable ids: explicit entries win, otherwise acceptance by position. */
export function requirementCriteriaOf(raw) {
  const explicit = (Array.isArray(raw?.criteria) ? raw.criteria : [])
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.text === 'string')
    .map((entry, at) => ({ id: String(entry.id ?? 'AC-' + (at + 1)), text: String(entry.text) }))
  if (explicit.length > 0) return explicit
  const acceptance = (Array.isArray(raw?.acceptance) ? raw.acceptance : [])
    .map((entry) => String(entry))
    .filter((entry) => entry.trim() !== '')
  return acceptance.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
}

/** The latest evidence object the record's trace holds for one requirement, if any. */
export function requirementEvidenceOf(record, requirementId) {
  const entries = []
  for (const row of Array.isArray(record?.trace) ? record.trace : []) {
    if (row === null || typeof row !== 'object' || String(row.requirementId ?? '') !== String(requirementId)) continue
    for (const task of Array.isArray(row.tasks) ? row.tasks : []) {
      for (const entry of Array.isArray(task?.evidence) ? task.evidence : []) {
        if (entry !== null && typeof entry === 'object' && !Array.isArray(entry)) entries.push(entry)
      }
    }
  }
  entries.sort((left, right) => String(right.finishedAt ?? '').localeCompare(String(left.finishedAt ?? '')))
  return entries.length === 0 ? null : entries[0]
}

/**
 * THE HUMAN LAYER THE RECORD CARRIES, as the four strings the row renders. A requirement's own
 * layer wins; the record's layer is the fallback. Absent or all-empty reads undefined, so a row
 * without a human delta does not draw an empty band.
 */
export function analysisHumanOf(value) {
  if (value === null || typeof value !== 'object') return undefined
  const human = {
    what: String(value.what ?? ''),
    why: String(value.why ?? ''),
    status: String(value.status ?? ''),
    fromYou: String(value.fromYou ?? ''),
  }
  return human.what === '' && human.why === '' && human.status === '' && human.fromYou === '' ? undefined : human
}

/** A row title from the requirement text: the first sentence, clipped, never invented. */
export function requirementTitleOf(raw) {
  const text = String(raw?.text ?? '').trim()
  if (text === '') return String(raw?.id ?? '')
  const first = text.split(/(?<=[.!?])\s/)[0] || text
  return first.length > 120 ? first.slice(0, 117) + '…' : first
}

/**
 * THE REQUIREMENTS SCREEN READS THE ANALYSIS RECORD. A row carries what the record owns -
 * status, tier, source, criteria with ids, the evidence object, a deferral or a replacement -
 * and the mirror REQ id only as a link for the other modes. The debt flag comes from the
 * projection's list (index.debt.items), never from a second count in the panel.
 */
export function analysisRequirementRows(data) {
  const records = Array.isArray(data?.analysis) ? data.analysis : []
  const mirrorByKey = new Map()
  for (const entity of data?.entities instanceof Map ? data.entities.values() : []) {
    if (entity?.kind !== 'req') continue
    const ref = entity.frontmatter?.analysisRef
    if (ref !== null && typeof ref === 'object') mirrorByKey.set(String(ref.initiative ?? '') + '#' + String(ref.requirementId ?? ''), entity.id)
  }
  const rows = []
  for (const record of records) {
    if (record === null || typeof record !== 'object') continue
    const initiative = String(record.id ?? '')
    for (const [order, raw] of (Array.isArray(record.requirements) ? record.requirements : []).entries()) {
      if (raw === null || typeof raw !== 'object') continue
      const id = String(raw.id ?? '')
      if (id === '') continue
      const status = requirementStatusOf(raw)
      const criteria = requirementCriteriaOf(raw)
      const evidence = requirementEvidenceOf(record, id)
      const covered = evidence !== null && Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
      // THE BASIS IS A DOCUMENT AND A SECTION, not only a name: the record carries
      // source.document {path, sha256, section}, and the card names where the requirement was
      // stated. A record written before that field says so instead of inventing a section.
      const sourceDocument = raw.source !== null && typeof raw.source === 'object' && raw.source.document !== null && typeof raw.source.document === 'object'
        ? { path: String(raw.source.document.path ?? ''), section: String(raw.source.document.section ?? '') }
        : null
      const source = raw.source !== null && typeof raw.source === 'object'
        ? { by: String(raw.source.by ?? 'agent'), quote: String(raw.source.quote ?? ''), ...(sourceDocument === null ? {} : { document: sourceDocument }) }
        : { by: 'agent', quote: '' }
      const deferred = status === 'deferred' || raw.expiresAt !== undefined || raw.reason !== undefined
      rows.push({
        key: initiative + '#' + id,
        id,
        initiative,
        order,
        record,
        raw,
        reqId: mirrorByKey.get(initiative + '#' + id) ?? null,
        status,
        draft: raw.draft === true,
        archivedAt: raw.archivedAt === undefined ? '' : String(raw.archivedAt),
        archiveReason: String(raw.archiveReason ?? ''),
        tier: String(raw.tier ?? '') === '' ? 'normal' : String(raw.tier),
        ownerQuote: String(raw.ownerQuote ?? ''),
        source,
        text: String(raw.text ?? ''),
        title: requirementTitleOf(raw),
        human: analysisHumanOf(raw.human ?? record.human),
        capability: String(raw.capability ?? ''),
        criteria,
        covered,
        criteriaHash: String(raw.criteriaHash ?? ''),
        evidence,
        deferral: deferred
          ? { reason: String(raw.reason ?? ''), expiresAt: String(raw.expiresAt ?? ''), ownerQuote: String(raw.ownerQuote ?? raw.source?.quote ?? '') }
          : null,
        replacedBy: status === 'superseded' ? String(raw.by ?? '') : '',
        debt: false,
      })
    }
  }
  const items = Array.isArray(data?.index?.debt?.items) ? data.index.debt.items : []
  const debtKeys = new Set(items.map((item) => String(item?.initiative ?? '') + '#' + String(item?.requirementId ?? '')))
  for (const row of rows) row.debt = debtKeys.has(row.key)
  return rows
}


/**
 * THE STATUS A REQUIREMENT ROW SHOWS IS THE ANALYSIS RECORD'S, NEVER THE REQ MIRROR'S.
 * `state/req/*.md` carries `proposed`/`done` — the register's own vocabulary (CT-REQUIREMENT);
 * displaying it as the requirement status put a second, stale word on the panel. A REQ with
 * no loaded record returns null and the caller shows no status rather than the mirror word.
 */
export function analysisStatusOf(data, row) {
  const ref = row?.analysisRef !== null && typeof row?.analysisRef === 'object' ? row.analysisRef : row
  const initiative = String(ref?.initiative ?? '')
  const requirementId = String(ref?.requirementId ?? '')
  if (initiative === '' || requirementId === '') return null
  for (const record of Array.isArray(data?.analysis) ? data.analysis : []) {
    if (String(record?.id ?? '') !== initiative) continue
    for (const raw of Array.isArray(record.requirements) ? record.requirements : []) {
      if (String(raw?.id ?? '') === requirementId) return requirementStatusOf(raw)
    }
  }
  return null
}
/** True when a deferred row's deadline has passed (the row is in debt by CT-DEBT). */
export function deferralOverdue(row, nowMs = Date.now()) {
  if (row?.deferral === null || row?.deferral === undefined) return false
  const expires = Date.parse(String(row.deferral.expiresAt ?? ''))
  return Number.isFinite(expires) ? expires <= nowMs : row.status === 'deferred'
}

/** The one sentence the owner reads under every row: what the requirement needs from THEM. */
export function requirementOwnerNeed(row, nowMs = Date.now()) {
  if (row === null || row === undefined) return 'The requirement cannot be read; there is nothing to say about it.'
  if (row.tier === 'backlog') return 'Nothing now: this is backlog and it does not count as debt.'
  switch (row.status) {
    case 'proven': return 'Nothing. The proof holds until the criteria or the build change.'
    case 'unverified': return 'Proof needed: close a task with an accepted case run that covers every criterion.'
    case 'violated': return 'A decision is needed: fix and re-check, or defer with a reason, a date and your quote.'
    case 'deferred':
      if (!deferralOverdue(row, nowMs)) return 'Until ' + dateRu(row.deferral?.expiresAt) + ' — nothing. After that date the requirement returns to debt on its own.'
      return 'The deferral expired: give proof, or defer again with a new date and your quote.'
    case 'withdrawn': return 'Nothing. The requirement was withdrawn; the quote explains why.'
    case 'superseded': return 'Nothing. The requirement was replaced by ' + (row.replacedBy === '' ? 'another requirement' : row.replacedBy) + '.'
    default: return 'The status is not recognized; the panel does not guess what it means.'
  }
}

/** The short proof state a row shows: a run, a failure, a deferral date, or none. */
export function requirementProofState(row) {
  const evidence = row?.evidence
  if (evidence !== null && evidence !== undefined) {
    const ok = Number(evidence.exitCode) === 0
    // AN ACCEPTED RUN IS NOT A STANDING PROOF: while the requirement is unverified the run is
    // history, and the row must not read "Accepted run" beside "unverified".
    // THE WORD FOLLOWS THE RUN, NOT THE STATUS: a proven requirement whose last run failed
    // must not read "Accepted run" (found by the plan-groups test, 2026-12-06).
    const label = ok
      ? (row?.status === 'proven' ? 'Accepted run' : 'Last run accepted')
      : 'Last run refused'
    return label + ' · ' + dateTimeRu(evidence.finishedAt)
  }
  if (row?.status === 'deferred') return row.deferral?.expiresAt ? 'Deferred until ' + dateRu(row.deferral.expiresAt) : 'Deferred without a date'
  if (row?.status === 'withdrawn') return 'Withdrawn'
  if (row?.status === 'superseded') return 'Superseded'
  return 'No evidence'
}

export function dateLabel(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'no date recorded'
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateTimeLabel(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'no time recorded'
  return new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function shortValue(value) {
  const text = String(value ?? '')
  if (text === '') return 'not recorded'
  const bare = text.startsWith('sha256:') ? text.slice(7) : text
  return (text.startsWith('sha256:') ? 'sha256:' : '') + bare.slice(0, 12) + '…'
}

/**
 * One class per status, not four shared tones: `active` and `review` used to be the same
 * colour, and `open` had none, so a board could not be read by colour. Unknown statuses
 * fall back to a neutral chip instead of looking like a completed one.
 */
export const STATUS_TONE = {
  proposed: 'proposed', open: 'open', active: 'active', running: 'running', idle: 'muted', review: 'review',
  blocked: 'blocked', failing: 'failing', rejected: 'rejected', done: 'done',
  verified: 'verified', accepted: 'accepted', cancelled: 'cancelled', superseded: 'superseded',
  dropped: 'dropped', stale: 'stale', unverified: 'unverified',
  proven: 'proven', violated: 'violated', deferred: 'deferred', withdrawn: 'withdrawn',
  'needs-rebrief': 'attention',
}
export function statusTone(status) {
  return STATUS_TONE[String(status ?? '')] ?? 'muted'
}

export function titleOf(entity, fallback) {
  const title = entity?.frontmatter?.title
  return typeof title === 'string' && title.trim() !== '' ? title : fallback ?? String(entity?.id ?? '')
}

export function shortHash(value) {
  if (typeof value !== 'string' || value === '') return 'no hash recorded'
  const bare = value.startsWith('sha256:') ? value.slice(7) : value
  return `${value.startsWith('sha256:') ? 'sha256:' : ''}${bare.slice(0, 12)}…`
}

