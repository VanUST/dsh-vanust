import { eidOf } from './merge.mjs'
import { COUNTERS_SCHEMA_VERSION, DIGEST_LIMIT_BYTES, INDEX_SCHEMA_VERSION, TEST_QUARANTINE, byId, byStatusThenId, cell, debtProjection, driftProjection, mutationProjection, taskRequirementIds, truncateBytes } from './views-data.mjs'
import { requirementStatusOf } from './views-plan-rows.mjs'
export function indexProjection(model, { lastSeq = 0, generatedAt = null, initiatives = [], debt = undefined, drift = undefined, cases = [], review = undefined } = {}) {
  const debtView = debtProjection(debt)
  const driftView = driftProjection(drift)
  const index = {
    schemaVersion: INDEX_SCHEMA_VERSION,
    // The journal revision these views were built from; the panel compares it with the journal
    // it sees to say how far the views lag. `generatedAt` is the time of that generation.
    lastSeq,
    generatedAt,
    // THE QUARANTINE IS COUNTED, NOT HIDDEN: the panel shows the number and the list.
    quarantine: { count: TEST_QUARANTINE.length, items: TEST_QUARANTINE.map((entry) => ({ ...entry })) },
    counts: {
      req: model.reqs.length,
      task: model.tasks.length,
      // Live TEST rows, plus the retired ones named on their own key: the panel's TEST counter
      // must mean the same thing the snapshot's figure does.
      test: testCounts(model).live,
      testRetired: testCounts(model).retired,
      decision: model.decisions.length,
    },
    // The evidence debt is derived once, by the Analysis Record; this file carries its answer
    // so the panel and any other reader never re-count "unproven". Absent without that plugin.
    ...(debtView === undefined ? {} : { debt: debtView }),
    // THE RUN'S DRIFT. The core compared the running server with the installation; this file
    // carries the answer so the panel (and any reader) never recomputes it.
    ...(driftView === undefined ? {} : { drift: driftView }),
    // EX-4: the case strength is a MEASUREMENT, not an opinion; the panel reads these counts.
    mutation: mutationProjection(cases),
    ...(review === undefined ? {} : { review }),
    // THE PANEL'S FIRST PAINT READS THIS ONE FILE. It used to follow the index with one read
    // per entity (hundreds of round trips, several seconds); the rows below carry every field
    // a list or a card draws, and the entity file is fetched only when a body is opened.
    // THE FIRST LEVEL OF THE HIERARCHY READS THIS FILE ALONE. `initiative` and `requirementId`
    // come from the REQ's `analysisRef`, which the model already carries; before they were
    // listed here the panel had to read every state/req/*.md to find them. Additive: the keys
    // above keep their names and meaning.
    reqs: model.reqs.map((req) => ({
      id: req.id,
      title: req.title,
      status: req.status,
      ...(typeof req.updatedAt === 'string' ? { updatedAt: req.updatedAt } : {}),
      initiative: req.analysisRef?.initiative ?? null,
      requirementId: req.analysisRef?.requirementId ?? null,
      tasks: req.tasks,
      tests: req.tests,
      decisions: req.decisions,
    })),
    //
    // THE INITIATIVES' FULL TITLES LIVE HERE, NOT IN plan.yaml. The plan view cuts a title to stay
    // inside its 4096-byte budget (PLAN_YAML_TITLE_LIMIT), and a cut title cannot be restored by a
    // reader; the panel already reads this file for its first paint, so the whole title travels
    // beside the rows it draws. Additive: every previous key keeps its name and meaning.
    initiatives: (Array.isArray(initiatives) ? initiatives : [])
      .filter((record) => record !== null && typeof record === 'object' && typeof record.id === 'string')
      .sort((left, right) => String(left.id).localeCompare(String(right.id)))
      .map((record) => ({
        id: record.id,
        title: typeof record.title === 'string' ? record.title : '',
        status: typeof record.status === 'string' ? record.status : 'unknown',
      })),
    tasks: model.tasks.map((task) => {
      // ONE CANONICAL FIELD FOR THE LINK. The row always names the LIST, whether the stored task
      // used the single `reqId` or a batch: a reader never has to guess between two spellings and
      // a task with two requirements cannot read as a task with none. `reqId` stays as the derived
      // primary requirement for readers that predate the list; it is never a second source of truth.
      const reqIds = taskRequirementIds(task)
      return {
      id: task.id,
      title: task.title,
      reqIds,
      reqId: reqIds[0] ?? null,
      status: task.status,
      chore: task.chore === true,
      ...(Array.isArray(task.steps) && task.steps.length > 0 ? { steps: task.steps.length, stepsDone: Number.isSafeInteger(task.stepsDone) ? task.stepsDone : 0 } : {}),
      // LIST FIELDS ONLY. The card needs title/status/progress/sessions and the drawer's
      // details (scope, acceptance, result, full steps) come from the entity file when the
      // card is opened; putting them here made index.json 790 KB (over the reader's page cap).
      ...(typeof task.role === 'string' && task.role !== '' ? { role: task.role } : {}),
      ...(typeof task.preset === 'string' && task.preset !== '' ? { preset: task.preset } : {}),
      ...(task.inline === true ? { inline: true } : {}),
      ...(task.owner !== undefined && task.owner !== null ? { owner: task.owner } : {}),
      ...(Array.isArray(task.sessions) && task.sessions.length > 0 ? { sessions: task.sessions } : {}),
      ...(typeof task.updatedAt === 'string' ? { updatedAt: task.updatedAt } : {}),
      }
    }),
    tests: model.tests.map((test) => ({ id: test.id, title: test.title, reqId: test.reqId, status: test.status, authorRole: test.authorRole ?? null, command: test.command ?? null, ...(typeof test.updatedAt === 'string' ? { updatedAt: test.updatedAt } : {}), evidenceRefs: test.evidenceRefs })),
    decisions: model.decisions.map((decision) => ({ id: decision.id, title: decision.title, status: decision.status, ...(typeof decision.updatedAt === 'string' ? { updatedAt: decision.updatedAt } : {}) })),
  }
  return index
}

/**
 * `index.json`: the machine contract (a human reads board.md/digest.md). ONE LINE, deliberately:
 * the gateway pages a read at 5000 lines, and a pretty index of a few hundred entities crosses
 * that, so compact JSON keeps the panel's first paint at one read.
 */
export function renderIndex(model, options = {}) {
  return `${JSON.stringify(indexProjection(model, options))}\n`
}

/**
 * `counters.json`: the numbers the session header's State badge polls every five seconds.
 *
 * WHY IT EXISTS. The badge read the whole `index.json` (463 017 B on this workspace) every five
 * seconds in every open chat, and drew four numbers of it. This projection is the same
 * derivation seen small: every value is READ OFF the index projection object of the same pass, so
 * the two files cannot disagree and nothing is counted a second time.
 *
 * WHAT IT CARRIES: the task counters the badge shows (unfinished = neither done nor cancelled,
 * active = status active), the evidence debt's count and its oldest item's `createdAt` (the debt
 * key is null when the Analysis Record is not mounted - an unknown debt is not a zero), the
 * requirement counters by the status the analysis record stores, the build drift's status and
 * count (null when nothing was compared), the journal revision and the generation time.
 * SUBAGENTS ARE NOT HERE: they are live child sessions of the chat, not a workspace fact.
 */
export function countersProjection(index) {
  const tasks = Array.isArray(index?.tasks) ? index.tasks : []
  let unfinished = 0
  let active = 0
  for (const task of tasks) {
    const status = String(task?.status ?? '')
    if (status === 'active') active += 1
    if (status !== 'done' && status !== 'cancelled') unfinished += 1
  }
  const reqs = Array.isArray(index?.reqs) ? index.reqs : []
  // THE SAME DICTIONARY AS THE PLAN: the legacy stored status `planned` reads as `unverified`.
  const byStatus = (status) => reqs.filter((req) => requirementStatusOf(req) === status).length
  const debt = index !== null && typeof index === 'object' && index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count)
    ? { count: index.debt.count, oldest: oldestDebtCreatedAt(index.debt.items) }
    : null
  const drift = index !== null && typeof index === 'object' && index.drift !== null && typeof index.drift === 'object'
    ? { status: String(index.drift.status ?? 'unknown'), count: Number.isInteger(index.drift.count) ? index.drift.count : null }
    : null
  return {
    schemaVersion: COUNTERS_SCHEMA_VERSION,
    generatedAt: typeof index?.generatedAt === 'string' ? index.generatedAt : null,
    lastSeq: Number.isInteger(index?.lastSeq) ? index.lastSeq : 0,
    tasks: { unfinished, active },
    requirements: {
      unverified: byStatus('unverified'),
      proven: byStatus('proven'),
      violated: byStatus('violated'),
      deferred: byStatus('deferred'),
    },
    debt,
    drift,
  }
}

/** The earliest `createdAt` the debt list names, or null when it names none. */
export function oldestDebtCreatedAt(items) {
  const times = (Array.isArray(items) ? items : [])
    .map((item) => String(item?.createdAt ?? ''))
    .filter((value) => value !== '')
  return times.length === 0 ? null : times.sort()[0]
}

/**
 * `cases.json`: the case library as one read for the panel's third level.
 *
 * WHERE THE RUNS COME FROM. A case has two carriers of its run history: the record's own
 * `runs[]` and the artifact directory `docs/cases/runs/<case>/<runId>/`. This index reads
 * `runs[]`: it already holds the last run's `runId`, `mode`, `exitCode`, `at` and
 * `passed`, while the directory holds logs of the same runs. The case tool caps `runs[]` at
 * KEEP_RUNS = 20 (`scripts/ledger/test-cases/lib/runner.mjs`), so `runCount` is the number of
 * RECORDED runs, not every run the case ever had.
 *
 * A case whose `reqId` is missing or names no REQ in `state/` stays in the index exactly as
 * the library holds it and carries `reqMark`: `missing` or `unknown`. Repairing the library
 * is a separate job; the index does not hide the row or invent a requirement.
 */
export function renderCasesIndex(cases = [], model = { reqs: [] }) {
  const knownReqs = new Set((Array.isArray(model.reqs) ? model.reqs : []).map((req) => req.id))
  const rows = (Array.isArray(cases) ? cases : [])
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string')
    .map((entry) => {
      const runs = Array.isArray(entry.runs) ? entry.runs.filter((run) => run !== null && typeof run === 'object') : []
      const last = runs.length > 0 ? runs[runs.length - 1] : null
      const reqId = entry.reqId ?? null
      return {
        id: entry.id,
        title: typeof entry.title === 'string' ? entry.title : '',
        status: typeof entry.status === 'string' ? entry.status : 'unknown',
        ...(typeof entry.updatedAt === 'string' ? { updatedAt: entry.updatedAt } : {}),
        reqId,
        reqMark: reqId === null || reqId === '' ? 'missing' : knownReqs.has(String(reqId)) ? null : 'unknown',
        linkedTaskId: typeof entry.linkedTaskId === 'string' && entry.linkedTaskId !== '' ? entry.linkedTaskId : null,
        automated: entry.automated === true,
        lastRun: last === null ? null : {
          runId: typeof last.runId === 'string' ? last.runId : null,
          mode: typeof last.mode === 'string' ? last.mode : null,
          exitCode: Number.isInteger(last.exitCode) ? last.exitCode : null,
          at: typeof last.at === 'string' ? last.at : null,
          passed: last.passed === true,
        },
        runCount: runs.length,
      }
    })
    .sort(byId)
  // One line like index.json: the panel pages a read and reads the whole library in one go.
  return `${JSON.stringify(rows)}\n`
}

/** `board.md`: the TASK board grouped by status in a fixed order. */
export function renderBoard(model) {
  const lines = ['# Board', '', 'GENERATED — DO NOT EDIT. Regenerated from `state/task/` by `regenerateViews()`.', '']
  if (model.tasks.length === 0) return `${lines.join('\n')}No tasks.\n`
  const groups = new Map()
  for (const task of [...model.tasks].sort(byStatusThenId)) {
    if (!groups.has(task.status)) groups.set(task.status, [])
    groups.get(task.status).push(task)
  }
  for (const [status, tasks] of groups) {
    lines.push(`## ${status} (${tasks.length})`, '')
    lines.push('| id | title | reqs | steps | chore |')
    lines.push('|---|---|---|---|---|')
    for (const task of tasks) {
      const reqs = Array.isArray(task.reqIds) && task.reqIds.length > 0 ? task.reqIds.join(', ') : (task.reqId ?? '—')
      const steps = Array.isArray(task.steps) && task.steps.length > 0 ? `${Number.isSafeInteger(task.stepsDone) ? task.stepsDone : 0}/${task.steps.length}` : '—'
      lines.push(`| ${task.id} | ${cell(task.title)} | ${reqs} | ${steps} | ${task.chore === true ? 'yes' : 'no'} |`)
    }
    lines.push('')
  }
  return lines.join('\n')
}

/** `traceability.md`: REQ → tasks/tests, with a stale link called out. */
export function renderTraceability(model, staleIds = new Set()) {
  const lines = ['# Traceability', '', 'GENERATED — DO NOT EDIT. Regenerated from `state/` by `regenerateViews()`.', '']
  lines.push('| REQ | status | tasks | tests | decisions | stale links |')
  lines.push('|---|---|---|---|---|---|')
  for (const req of model.reqs) {
    const stale = staleIds.has(req.id) ? 'yes' : 'no'
    lines.push(`| ${req.id} | ${req.status} | ${req.tasks.join(', ') || '—'} | ${req.tests.join(', ') || '—'} | ${req.decisions.join(', ') || '—'} | ${stale} |`)
  }
  lines.push('')
  lines.push('## Tests', '')
  lines.push('| TEST | req | status | evidence |')
  lines.push('|---|---|---|---|')
  for (const test of model.tests) {
    lines.push(`| ${test.id} | ${test.reqId ?? '—'} | ${test.status} | ${test.evidenceRefs.map((ref) => ref.id).join(', ') || '—'} |`)
  }
  return `${lines.join('\n')}\n`
}

/** `map/REQ-*.mmd`: one mermaid subgraph per REQ with its tasks and tests. */
export function renderMaps(model) {
  const files = {}
  for (const req of model.reqs) {
    const lines = [`%% GENERATED — DO NOT EDIT. REQ ${req.id}`, 'graph LR', `  ${req.id.replace(/-/g, '_')}["${req.id}: ${String(req.title ?? '').replace(/"/g, "'")}"]`]
    for (const taskId of req.tasks) lines.push(`  ${taskId.replace(/-/g, '_')}["${taskId}"] --> ${req.id.replace(/-/g, '_')}`)
    for (const testId of req.tests) lines.push(`  ${testId.replace(/-/g, '_')}["${testId}"] --> ${req.id.replace(/-/g, '_')}`)
    files[`map/${req.id}.mmd`] = `${lines.join('\n')}\n`
  }
  return files
}

/**
 * The session statuses that still mean working. The task ledger records `active`/`sleeping`
 * (plus `paused`); `running` is the runtime's own word for the same thing, so both count. A
 * settled session is `sleeping` and is not working.
 */
export const WORKING_SESSION_STATUSES = ['active', 'running']

/**
 * How many agents the ledger records as working: the task rows' sessions whose status is still
 * working, counted once per session id. This is a projection of the ledger, not a live probe of
 * the runtime - the digest and the snapshot never touch a running process.
 */
export function activeAgentCount(model) {
  const ids = new Set()
  for (const task of model.tasks) {
    if (!Array.isArray(task.sessions)) continue
    for (const session of task.sessions) {
      if (session === null || typeof session !== 'object') continue
      if (typeof session.sessionId !== 'string' || session.sessionId === '') continue
      if (!WORKING_SESSION_STATUSES.includes(session.status)) continue
      ids.add(session.sessionId)
    }
  }
  return ids.size
}

/**
 * A TEST row whose case was retired: the row stays (with its caseId) as the requirement's trace,
 * but it is not live work, so the TEST figure does not count it. ONE meaning for the figure,
 * shared by the snapshot, the digest and index.json.
 */
export const RETIRED_TEST_STATUSES = new Set(['deprecated'])

/** How many TEST rows are live and how many are retired (terminal). */
export function testCounts(model) {
  const tests = Array.isArray(model.tests) ? model.tests : []
  let retired = 0
  for (const test of tests) if (RETIRED_TEST_STATUSES.has(test.status)) retired += 1
  return { live: tests.length - retired, retired }
}

/** The one spelling of the TEST figure: live, with the retired rows named when there are any. */
export function testFigure(model) {
  const { live, retired } = testCounts(model)
  return retired > 0 ? `${live} (${retired} retired)` : String(live)
}

/** `snapshot.md`: counts and the last journal sequence (never a wall clock). */
export function renderSnapshot(model, { lastSeq = 0, debt = undefined, drift = undefined } = {}) {
  const debtView = debtProjection(debt)
  const driftView = driftProjection(drift)
  const oldest = debtView?.items?.[0]
  // The debt line carries the stored createdAt of the oldest unproven requirement, never an
  // age: unchanged analysis records produce identical bytes on every regeneration.
  const debtLine = debtView === undefined
    ? undefined
    : (oldest === undefined ? `- DEBT: ${debtView.count}` : `- DEBT: ${debtView.count} (oldest ${oldest.initiative}/${oldest.requirementId} since ${oldest.createdAt})`)
  // The line names what was not measured: a reader must not take an incomplete comparison
  // for equality. `unknown` already says the answer is unknown; `behind` may still be partial.
  const unmeasuredNote = driftView !== undefined && driftView.unmeasured.length > 0
    ? `; unmeasured: ${driftView.unmeasured.join(', ')}`
    : ''
  const driftLine = driftView === undefined
    ? undefined
    : `- DRIFT: ${driftView.status}${driftView.count === null ? '' : ` (${driftView.count} change${driftView.count === 1 ? '' : 's'})`}${unmeasuredNote}`
  const lines = ['# State snapshot', '', 'GENERATED — DO NOT EDIT.', '', `- last journal event: ${lastSeq}`, `- REQ: ${model.reqs.length}`, `- DECISION: ${model.decisions.length}`, `- TASK: ${model.tasks.length}`, `- TEST: ${testFigure(model)}`, ...(debtLine === undefined ? [] : [debtLine]), ...(driftLine === undefined ? [] : [driftLine]), `- active agents: ${activeAgentCount(model)}`, '', '## Tasks by status', '']
  const counts = new Map()
  for (const task of model.tasks) counts.set(task.status, (counts.get(task.status) ?? 0) + 1)
  for (const status of [...counts.keys()].sort()) lines.push(`- ${status}: ${counts.get(status)}`)
  return `${lines.join('\n')}\n`
}

/** `digest.md`: the small block the L1 layer will deliver; hard-capped. */
export function renderDigest(model, { lastSeq = 0, limit = DIGEST_LIMIT_BYTES } = {}) {
  const lines = ['# Project state', '', 'GENERATED — DO NOT EDIT.', '', `REQ ${model.reqs.length} · TASK ${model.tasks.length} · TEST ${testFigure(model)} · event ${lastSeq}`, '']
  // THE GAPS COME FIRST, so the hard cap can never hide them: a full register is exactly the
  // case where the reader must know that the REQ have no tasks and the tasks have no reqId.
  const OPEN_REQ = ['proposed', 'open', 'accepted', 'in_progress']
  const reqsWithoutTasks = model.reqs.filter((req) => req.tasks.length === 0)
  const tasksWithoutReq = model.tasks.filter((task) => taskRequirementIds(task).length === 0)
  const testsWithoutReq = model.tests.filter((test) => typeof test.reqId !== 'string' || test.reqId === '')
  if (reqsWithoutTasks.length > 0 || tasksWithoutReq.length > 0 || testsWithoutReq.length > 0) {
    lines.push('## Gaps', '')
    if (reqsWithoutTasks.length > 0) {
      const ids = reqsWithoutTasks.slice(0, 10).map((req) => req.id)
      lines.push(`- REQ without TASK: ${reqsWithoutTasks.length} (${ids.join(', ')}${reqsWithoutTasks.length > ids.length ? ', …' : ''})`)
    }
    if (tasksWithoutReq.length > 0) lines.push(`- TASK without reqId: ${tasksWithoutReq.length}`)
    if (testsWithoutReq.length > 0) lines.push(`- TEST without reqId: ${testsWithoutReq.length}`)
    lines.push('')
  }
  const openReqs = model.reqs.filter((req) => OPEN_REQ.includes(req.status)).sort(byId)
  if (openReqs.length > 0) {
    lines.push(`## Open requirements (${openReqs.length})`, '')
    for (const req of openReqs.slice(0, 20)) lines.push(`- ${req.id} ${req.status}: ${cell(req.title).slice(0, 100)}`)
    if (openReqs.length > 20) lines.push(`- … and ${openReqs.length - 20} more`)
    lines.push('')
  }
  const open = model.tasks.filter((task) => task.status === 'open' || task.status === 'active' || task.status === 'review')
  if (open.length > 0) {
    lines.push(`## Open work (${open.length})`, '')
    for (const task of open.sort(byStatusThenId).slice(0, 24)) lines.push(`- ${task.id} ${task.status}: ${cell(task.title).slice(0, 100)}${task.reqId ? ` (${task.reqId})` : ''}`)
    if (open.length > 24) lines.push(`- … and ${open.length - 24} more`)
    lines.push('')
  }
  return truncateBytes(`${lines.join('\n')}\n`, limit)
}

/** Requirement statuses the analysis record uses for a CONFIRMED requirement. */


/** The history projection: events of plan items and requirements, with tombstones joined by operationId. */
export function historyProjection({ events = [], tombstones = [], records = [], lastSeq = 0, sourceHash = '' } = {}) {
  const eventEid = (event) => typeof event?.eid === 'string' && event.eid !== '' ? event.eid : eidOf(event)
  const reasonOf = (event) => typeof event?.change?.reason === 'string' && event.change.reason !== '' ? event.change.reason : 'Причина не записана'
  const snapshot = (event) => event === undefined ? null : { record: event.record ?? null, body: typeof event.body === 'string' ? event.body : null }
  const seenPlanEvents = new Set()
  const planEvents = events.filter((event) => event?.kind === 'plan' && typeof event?.id === 'string').filter((event) => { const id = eventEid(event); if (seenPlanEvents.has(id)) return false; seenPlanEvents.add(id); return true }).sort((a, b) => String(a.at).localeCompare(String(b.at)) || eventEid(a).localeCompare(eventEid(b)))
  const byPlanItem = []
  const previous = new Map()
  for (const event of planEvents) {
    const before = previous.get(event.id)
    const row = {
      eid: eventEid(event), at: event.at, revision: event.revision ?? null, action: String(event.op ?? 'update'),
      reason: reasonOf(event), before: snapshot(before), after: snapshot(event), deleted: event.op === 'delete',
      complete: reasonOf(event) !== 'Причина не записана' && (event.op !== 'update' || before !== undefined),
    }
    byPlanItem.push({ planId: event.id, ...row })
    previous.set(event.id, event)
  }
  const byRequirement = []
  for (const record of Array.isArray(records) ? records : []) {
    for (const entry of Array.isArray(record?.history) ? record.history : []) {
      for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
        const reason = typeof change.reason === 'string' && change.reason !== '' ? change.reason : 'Причина не записана'
        byRequirement.push({ requirementId: change.requirementId, initiative: record.id, eid: 'analysis:' + record.id + ':' + entry.revision + ':' + change.requirementId, at: entry.at, revision: entry.revision, version: change.version, action: entry.action, reason, before: change.before ?? null, after: change.after ?? null, deleted: false, complete: reason !== 'Причина не записана' && Boolean(change.before) && Boolean(change.after) })
      }
    }
  }
  const removedEvents = new Map()
  for (const event of events) if (event?.kind === 'requirement-removed' && typeof event.operationId === 'string') removedEvents.set(event.operationId, event)
  const seen = new Set()
  for (const tomb of Array.isArray(tombstones) ? tombstones : []) {
    const operationId = typeof tomb?.operationId === 'string' ? tomb.operationId : ''
    if (operationId !== '' && seen.has(operationId)) continue
    if (operationId !== '') seen.add(operationId)
    const event = operationId === '' ? undefined : removedEvents.get(operationId)
    const before = tomb.requirement ?? null
    const reason = typeof tomb.reason === 'string' && tomb.reason !== '' ? tomb.reason : 'Причина не записана'
    byRequirement.push({ requirementId: tomb.requirementId, initiative: tomb.initiative, eid: event === undefined ? 'tombstone:' + (operationId || tomb.at) : eventEid(event), at: event?.at ?? tomb.at, revision: tomb.rev ?? event?.rev ?? null, version: tomb.requirementVersion ?? null, action: 'delete-requirement', reason, before, after: null, deleted: true, complete: Boolean(event) && reason !== 'Причина не записана', operationId: operationId || null })
  }
  byPlanItem.sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.eid).localeCompare(String(b.eid)))
  byRequirement.sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.eid).localeCompare(String(b.eid)))
  return { schemaVersion: 1, lastSeq, sourceHash, byRequirement, byPlanItem }
}


/** Review projection: versions are SHA-256, repeats and stale files never count as reviewed. */
export function reviewProjection(events = [], currentFiles = {}, lastSeq = 0) {
  const reviews = []
  const rows = events.filter((event) => event !== null && typeof event === 'object' && event.op === 'review').sort((a, b) => String(a.at).localeCompare(String(b.at)) || eidOf(a).localeCompare(eidOf(b)))
  const fileRow = (entry) => {
    const path = String(entry?.path ?? '')
    const version = String(entry?.version ?? '')
    const currentVersion = Object.prototype.hasOwnProperty.call(currentFiles, path) ? currentFiles[path] : null
    return { path, version, currentVersion, stale: currentVersion !== version, deleted: currentVersion === null }
  }
  const replyEvents = events.filter((event) => event !== null && typeof event === 'object' && event.op === 'review-reply')
  for (const event of rows) {
    const changed = (Array.isArray(event.changed) ? event.changed : []).map(fileRow)
    const reviewed = (Array.isArray(event.reviewed) ? event.reviewed : []).map(fileRow)
    const uniqueChanged = new Map()
    for (const row of changed) if (row.path !== '' && !row.deleted && !uniqueChanged.has(row.path)) uniqueChanged.set(row.path, row)
    const uniqueReviewed = new Map()
    for (const row of reviewed) if (row.path !== '' && row.currentVersion === row.version && !uniqueReviewed.has(row.path)) uniqueReviewed.set(row.path, row)
    const measured = event.measured === true
    const percent = measured && uniqueChanged.size > 0 ? Math.round((uniqueReviewed.size / uniqueChanged.size) * 100) : null
    const missingReason = typeof event.missingReason === 'string' && event.missingReason !== '' ? event.missingReason : (measured ? null : 'измерение не записано')
    const replies = (Array.isArray(event.replies) ? event.replies : []).map((reply) => ({ ...reply }))
    for (const reply of replyEvents) {
      if (reply.questionId !== event.questionId) continue
      const linked = reply.remarkId !== undefined || reply.replies === undefined
      if (!linked) continue
      if (replies.some((row) => row.messageId === reply.messageId)) continue
      replies.push({ remarkId: reply.remarkId, messageId: reply.messageId, authorRole: reply.authorRole, text: reply.text, at: reply.at })
    }
    const review = {
      eid: typeof event.eid === 'string' && event.eid !== '' ? event.eid : eidOf(event), questionId: event.questionId, messageId: event.messageId, at: event.at,
      basis: event.basis ?? {}, requirements: Array.isArray(event.requirements) ? event.requirements : [],
      changed, reviewed, remarks: Array.isArray(event.remarks) ? event.remarks : [], replies,
      measured, missingReason, percent, changedAfter: changed.filter((row) => row.stale && !row.deleted), deleted: changed.filter((row) => row.deleted), complete: measured && percent !== null && changed.filter((row) => row.deleted).length === 0,
    }
    reviews.push(review)
  }
  const latest = reviews.at(-1)
  const summary = latest === undefined ? undefined : {
    measured: latest.measured, missingReason: latest.missingReason, reviewVersion: latest.eid,
    changed: latest.changed, reviewed: latest.reviewed, deleted: latest.deleted, ...(latest.percent === null ? {} : { percent: latest.percent }),
  }
  return { reviews, summary, document: { schemaVersion: 1, lastSeq, reviews } }
}
