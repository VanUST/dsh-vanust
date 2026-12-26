/**
 * PURPOSE
 *   Mirror one taskboard task into the project state as a TASK row, and hold the board's new
 *   precondition: a task needs a `reqId` (the REQ it implements) or an explicit `chore: true`
 *   with a non-empty `choreReason`. The TASK is found again by `boardId`, so every update of the
 *   board task updates the SAME state file.
 * INPUTS
 *   A taskboard task row (boardId, status, reqId or chore fields) and ccProjectState.
 * OUTPUTS
 *   TASK rows mirrored by boardId; refusals when the reqId or chore precondition fails.
 * KEYWORDS
 *   taskboard mirror, TASK, project state, reqId, chore
 * WHY THE REFUSAL IS HERE AND NOT IN THE TOOL
 *   `delegate_task`, `task_create` and the UI all reach the service; the precondition belongs
 *   where the write happens. It is enforced only when a project-state core is mounted: a
 *   composition without it keeps the old taskboard behaviour, which the existing proof scripts
 *   exercise directly.
 * ACCEPTS: R-PLAN
 * PROOF: node --test tests/ledger/taskboard/mirror.test.mjs */

const STATUS = {
  open: 'open',
  active: 'active',
  review: 'review',
  blocked: 'blocked',
  done: 'done',
  cancelled: 'cancelled',
  paused: 'blocked',
  // A row waiting for a new brief is still OPEN work: the register keeps it as open so the
  // restore after a lost board brings it back (CT-RESTORE); cancelled stays closed.
  'needs-rebrief': 'open',
}
/** What the register calls one board status. Exported: the startup check compares with it. */
export const registerStatus = (status) => STATUS[status] ?? 'open'
/** Does this task carry a requirement reference or a justified chore? */
export function hasRequirement(task) {
  const reqId = typeof task?.reqId === 'string' ? task.reqId.trim() : ''
  if (reqId !== '') return true
  // FR15: a batch task names its requirements in reqIds; one of them is enough.
  if (Array.isArray(task?.reqIds) && task.reqIds.some((id) => String(id).trim() !== '')) return true
  // FR8: a requirement-less task may exist only with an explicit, recorded waiver.
  if (task?.waiver !== undefined && task.waiver !== null && typeof task.waiver === 'object' && task.waiver.by === 'human' && typeof task.waiver.reason === 'string' && task.waiver.reason.trim() !== '') return true
  const reason = typeof task?.choreReason === 'string' ? task.choreReason.trim() : ''
  return task?.chore === true && reason !== ''
}
/** The refusal for `task_create`/`task_update` when the requirement is missing. */
export function reqRefusal() {
  return {
    ok: false,
    code: 'req_required',
    message: 'a task needs a reqId (the REQ it implements); or chore:true with a non-empty choreReason (side work); or a new requirement with capability and newRequirementWhy through analysis_upsert. Three exits: attach the work to an existing requirement, record it as side work with a reason, or justify the new requirement and let analysis_upsert mirror it into REQ.',
  }
}
/**
 * The concrete task the Tasks panel edits, in the shape a TASK row stores it. Every field is
 * present — an empty list or string CLEARS the value on update — because the board is the
 * source of truth for its task: dropping a scope line in the panel must drop it here too.
 *
 * The sessions come from `childSessionIds`, the one-child-one-task lease, not from the
 * historical `children[]` rows: a session handed to another task must not be offered as
 * this task's executor. `owner.sessionId` is the linked child the lease already names.
 * `createdAt` is when the SESSION was created (captured at the link from the runtime header),
 * not when it was linked here: a role session is reused, and the register keeps both ages.
 */
export function taskSpecifics(task) {
  const strings = (value) => (Array.isArray(value) ? value.map((item) => String(item).trim()).filter((item) => item !== '') : [])
  const acceptance = (Array.isArray(task?.acceptance) ? task.acceptance : [])
    .map((entry) => (typeof entry === 'string' ? { text: entry.trim(), done: false } : { text: String(entry?.text ?? '').trim(), done: entry?.done === true }))
    .filter((entry) => entry.text !== '')
  const children = new Map((Array.isArray(task?.children) ? task.children : []).filter((child) => typeof child?.sessionId === 'string').map((child) => [child.sessionId, child]))
  const sessions = []
  const seen = new Set()
  for (const sessionId of Array.isArray(task?.childSessionIds) ? task.childSessionIds : []) {
    if (typeof sessionId !== 'string' || sessionId === '' || seen.has(sessionId)) continue
    seen.add(sessionId)
    const child = children.get(sessionId)
    sessions.push({
      sessionId,
      ...(typeof child?.label === 'string' && child.label !== '' ? { label: child.label } : {}),
      ...(typeof child?.role === 'string' && child.role !== '' ? { role: child.role } : {}),
      ...(typeof child?.status === 'string' && child.status !== '' ? { status: child.status } : {}),
      ...(typeof child?.sessionStartedAt === 'string' && child.sessionStartedAt !== '' ? { createdAt: child.sessionStartedAt } : {}),
    })
  }
  const result = task?.result !== null && typeof task?.result === 'object' ? task.result : {}
  const owner = task?.owner !== null && typeof task?.owner === 'object' && typeof task.owner.label === 'string' && task.owner.label.trim() !== ''
    ? {
        kind: task.owner.kind === 'human' ? 'human' : 'agent',
        label: task.owner.label.trim(),
        ...(typeof task.owner.sessionId === 'string' && task.owner.sessionId !== '' ? { sessionId: task.owner.sessionId } : {}),
      }
    : null
  return {
    scope: strings(task?.scope),
    nonScope: strings(task?.nonScope),
    acceptance,
    role: typeof task?.role === 'string' ? task.role.trim() : '',
    preset: typeof task?.preset === 'string' ? task.preset.trim() : '',
    inline: task?.inline === true,
    owner,
    sessions,
    reqIds: strings(task?.reqIds),
    steps: strings(task?.steps),
    stepsDone: Number.isSafeInteger(task?.stepsDone) ? task.stepsDone : 0,
    resultSummary: typeof result.summary === 'string' ? result.summary : '',
    resultEvidence: strings(result.evidence),
    resultArtifacts: strings(result.artifacts),
  }
}
/** The TASK payload of a board task. */
export function taskPayload(task) {
  const reqId = typeof task?.reqId === 'string' && task.reqId.trim() !== '' ? task.reqId.trim() : undefined
  return {
    title: String(task?.title ?? '').slice(0, 140),
    status: registerStatus(task?.status),
    ...(reqId === undefined ? {} : { reqId }),
    // FR15: the batch — several requirements, the steps and their progress — travels with the
    // TASK, so the register and the board agree on what one acceptance unit covers.
    ...taskSpecifics(task),
    ...(task?.chore === true ? { chore: true } : {}),
    ...(typeof task?.choreReason === 'string' && task.choreReason.trim() !== '' ? { choreReason: task.choreReason.trim() } : {}),
    boardId: String(task?.id ?? ''),
    body: typeof task?.objective === 'string' ? task.objective : '',
  }
}
/**
 * Create or update the TASK that mirrors one board task.
 *
 * @returns {{ok: boolean, action?: 'created'|'updated', taskId?: string, code?: string, message?: string}}
 */
export async function mirrorTask(core, { cwd, task }) {
  if (core === undefined || core === null) return { ok: true, skipped: 'no-core' }
  const state = typeof core.open === 'function' ? core.open(cwd) : core
  const payload = taskPayload(task)
  let rows = []
  try {
    const listed = await state.list('task')
    rows = Array.isArray(listed?.rows) ? listed.rows : []
  } catch {
    rows = []
  }
  const existing = rows.find((row) => row.boardId === task.id)
  // THE REQUIREMENT RULE IS A CREATION RULE. A TASK exists because its board row had a
  // requirement (or a recorded chore waiver) when it was first mirrored; 239 of the board's
  // 265 rows predate that rule and have none, and refusing to UPDATE their existing TASK left
  // the register frozen: the owner changed a status on the board, the board wrote it, the
  // mirror refused, and the panel - which reads state/ - showed nothing. An existing row
  // follows its board row; only a NEW row needs the basis.
  if (existing === undefined && !hasRequirement(task)) return reqRefusal()
  try {
    if (existing === undefined) {
      const created = await state.create('task', payload)
      if (created?.ok === false) return { ok: false, code: created.code, message: created.message }
      return { ok: true, action: 'created', taskId: created.id }
    }
    const updated = await state.update(existing.id, { expectedRevision: existing.revision, ...payload })
    if (updated?.ok === false) return { ok: false, code: updated.code, message: updated.message }
    return { ok: true, action: 'updated', taskId: existing.id }
  } catch (error) {
    return { ok: false, code: 'mirror_failed', message: error instanceof Error ? error.message : String(error) }
  }
}
