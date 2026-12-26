import { STATUS_RELEVANCE, TASK_STATUS_CHOICES } from '../core.mjs'
import { durationLabel, errorText, listOf, relativeLabel, taskSessions } from './projection.mjs'
import { loadEntity, titleOf } from './requirement-rows.mjs'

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
  if (sort === 'oldest') {
    return list.sort((left, right) => String(left.createdAt ?? left.updatedAt ?? '').localeCompare(String(right.createdAt ?? right.updatedAt ?? '')) || byIdAsc(left, right))
  }
  if (sort === 'newest') {
    return list.sort((left, right) => String(right.createdAt ?? right.updatedAt ?? '').localeCompare(String(left.createdAt ?? left.updatedAt ?? '')) || byIdAsc(left, right))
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
 * THE RUN A ROW SHOWS: a child the board reports running is working since it linked to
 * this task; a task in review whose child finished is waiting for acceptance since that moment. Both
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
  // Prefer the task's recorded route. A future selection is not a measurement.
  const models = new Set(sessions.map(session => session.model).filter(Boolean))
  const recorded = entity?.route ?? task.route ?? fm.route
  const route = recorded ?? (task.status === 'active' ? sessions.find(session => sessionsById?.[session.sessionId]?.projectionValues?.modelSelection?.lastUsed?.model) : null)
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
    model: route?.model ?? '',
    modelCount: recorded ? 1 : models.size,
    provider: route?.provider ?? '',
    reasoningEffort: route?.reasoningEffort,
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
