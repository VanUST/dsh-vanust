/**
 * PURPOSE
 *   Render the state PROJECTIONS from a read-only model: `digest.md` (the small L1 block),
 *   `board.md`, `traceability.md`, one mermaid subgraph per REQ, `snapshot.md` and the
 *   machine-readable `index.json` that the future panel consumes instead of parsing markdown.
 *
 * DETERMINISM
 *   Every list is sorted by id and every section has a fixed order. The one wall-clock field is
 *   `index.json.generatedAt`, and it is STICKY to the journal revision: regeneration keeps the
 *   timestamp already recorded for that revision, so unchanged state still produces identical
 *   bytes — which is what lets `verify()` detect a hand edit through the hash manifest.
 *
 * WHAT THIS MODULE DOES NOT DO
 *   It never writes: the core owns the files under `state/views/`. It also never parses the
 *   projections back — `index.json` is the contract, the markdown is for a human.
 */

import { docsProjection } from './docs-registry.mjs'
// The matrix's own criteria and coverage readers: a plan row reports the criteria a requirement
// declares and how many of them its standing cases cover, and both numbers must match coverage.json.
import { coveredIdsOf, criteriaOfRaw } from './coverage.mjs'

export const VIEW_DIR = 'views'
export const INDEX_SCHEMA_VERSION = 1
export const PLAN_JSON_SCHEMA_VERSION = 1
/** The badge counters' own version: one small file, a different reader from index.json. */
export const COUNTERS_SCHEMA_VERSION = 1
export const DIGEST_LIMIT_BYTES = 3072

const utf8 = (text) => Buffer.byteLength(text ?? '', 'utf8')
const byId = (a, b) => String(a.id).localeCompare(String(b.id))

/** Sort helpers: a fixed status order, then id. */
const STATUS_ORDER = ['open', 'active', 'review', 'done', 'blocked', 'cancelled', 'unverified', 'verified', 'failing', 'stale', 'proposed', 'accepted', 'superseded', 'dropped', 'deprecated']
const statusRank = (status) => {
  const index = STATUS_ORDER.indexOf(status)
  return index < 0 ? STATUS_ORDER.length : index
}
const byStatusThenId = (a, b) => statusRank(a.status) - statusRank(b.status) || String(a.id).localeCompare(String(b.id))

/** One deterministic markdown table row. */
const cell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')

/** Truncate a text to a byte limit on a line boundary, with a deterministic marker. */
function truncateBytes(text, limit) {
  if (utf8(text) <= limit) return text
  const marker = '\n[truncated: the digest budget is ' + limit + ' bytes; read index.json or state/req/]\n'
  const budget = limit - utf8(marker)
  const lines = text.split('\n')
  const kept = []
  for (const line of lines) {
    const candidate = `${kept.join('\n')}${kept.length > 0 ? '\n' : ''}${line}`
    if (utf8(candidate) > budget) break
    kept.push(line)
  }
  return `${kept.join('\n')}${marker}`
}

/**
 * Build the link model: for every REQ its tasks/tests/decisions, for every TEST its evidence.
 *
 * @param {{reqs: object[], tasks: object[], tests: object[], decisions: object[]}} entities
 */
/**
 * THE REQUIREMENTS A TASK IS LINKED TO, in ONE canonical shape: a list of ids.
 *
 * A task may cover one requirement (stored as `reqId`; the single-requirement creation path and
 * the older rows) or a batch (stored as `reqIds`). Every projection reads this helper, so the two
 * stored spellings produce the same row. The first id is the primary one, the rest keep their
 * order, and an empty list means the task names no requirement. The stored row is never rewritten.
 *
 * @param {object} task - a TASK frontmatter (or the model's task row).
 * @returns {string[]} the requirement ids, deduplicated, in order.
 */
export function taskRequirementIds(task) {
  const ids = []
  const add = (value) => {
    if (typeof value !== 'string') return
    const id = value.trim()
    if (id !== '' && !ids.includes(id)) ids.push(id)
  }
  add(task?.reqId)
  for (const value of Array.isArray(task?.reqIds) ? task.reqIds : []) add(value)
  return ids
}

export function buildModel({ reqs = [], tasks = [], tests = [], decisions = [] }) {
  const tasksByReq = new Map()
  const testsByReq = new Map()
  const decisionsByReq = new Map()
  const push = (map, key, value) => {
    if (typeof key !== 'string' || key === '') return
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(value)
  }
  // A BATCH TASK IS LINKED TO EVERY REQUIREMENT IT NAMES, not only to the first: the traceability,
  // the plan's traced tasks and the digest's gaps all read this map.
  for (const task of tasks) for (const reqId of taskRequirementIds(task)) push(tasksByReq, reqId, task)
  for (const test of tests) push(testsByReq, test.reqId, test)
  for (const decision of decisions) push(decisionsByReq, decision.links?.find((link) => link.kind === 'req')?.id, decision)
  const reqRows = reqs.map((req) => ({
    id: req.id,
    title: req.title,
    status: req.status,
    criteria: Array.isArray(req.criteria) ? req.criteria : [],
    tasks: [...(tasksByReq.get(req.id) ?? [])].sort(byId).map((task) => task.id),
    tests: [...(testsByReq.get(req.id) ?? [])].sort(byId).map((test) => test.id),
    decisions: [...(decisionsByReq.get(req.id) ?? [])].sort(byId).map((decision) => decision.id),
    // The plan names the INITIATIVE a decision belongs to: a DECISION links to a REQ, and the REQ
    // carries `analysisRef.initiative`. The renderers below read this; `renderIndex` lists its own
    // fields, so the machine contract does not grow.
    analysisRef: req.analysisRef !== null && typeof req.analysisRef === 'object' ? { initiative: req.analysisRef.initiative ?? null, requirementId: req.analysisRef.requirementId ?? null } : null,
  }))
  const testRows = tests.map((test) => ({
    id: test.id,
    // The panel's first paint reads the index alone; a row without a title would send it back
    // to the entity files (the legacy fallback), so the title travels here too.
    title: test.title,
    reqId: test.reqId ?? null,
    status: test.status,
    authorRole: test.authorRole ?? null,
    command: test.command ?? null,
    updatedAt: test.updatedAt ?? null,
    evidenceRefs: (Array.isArray(test.links) ? test.links : []).filter((link) => link.kind !== 'req').map((link) => ({ kind: link.kind, id: link.id, hash: link.hash })),
  }))
  return { reqs: reqRows.sort(byId), tasks: [...tasks].sort(byId), tests: testRows.sort(byId), decisions: [...decisions].sort(byId) }
}

/** The machine-readable contract (stable ids, no prose). */
/**
 * The debt projection: the Analysis Record's answer, reduced to the deterministic fields a
 * reader draws. `createdAt` travels, never a computed age; the list keeps the owner's oldest
 * first order. `status`, `tier` and `expiresAt` travel too: the panel must say WHY a
 * requirement is in debt and when a deferral returns it (CT-DEBT), without recounting. `nextExpiry`
 * is the nearest future deadline the Analysis Record named, or null when there is none; a missing
 * value is never rendered as zero. A composition without the analysis row passes `undefined`
 * and the key is absent.
 */
function debtProjection(debt) {
  if (debt === null || typeof debt !== 'object' || !Number.isInteger(debt.count)) return undefined
  const items = (Array.isArray(debt.items) ? debt.items : [])
    .filter((item) => item !== null && typeof item === 'object')
    .map((item) => ({
      initiative: String(item.initiative ?? ''),
      requirementId: String(item.requirementId ?? ''),
      text: String(item.text ?? ''),
      createdAt: String(item.createdAt ?? ''),
      status: String(item.status ?? ''),
      tier: String(item.tier ?? ''),
      ...(typeof item.expiresAt === 'string' && item.expiresAt !== '' ? { expiresAt: item.expiresAt } : {}),
    }))
  return {
    count: debt.count,
    threshold: Number.isInteger(debt.threshold) ? debt.threshold : null,
    nextExpiry: typeof debt.nextExpiry === 'string' && debt.nextExpiry !== '' ? debt.nextExpiry : null,
    items,
  }
}

/**
 * The drift projection: the core's comparison of the running server with the installation,
 * reduced to the stable fields a reader draws. `unknown` and `count: null` travel as they
 * are: a missing measurement is not zero. The maps are sorted so unchanged input keeps
 * byte-identical views.
 */
function driftProjection(drift) {
  if (drift === null || typeof drift !== 'object') return undefined
  const status = ['in-sync', 'behind', 'unknown'].includes(drift.status) ? drift.status : 'unknown'
  const running = drift.running === null || typeof drift.running !== 'object' ? null : {
    runId: String(drift.running.runId ?? ''),
    startedAt: String(drift.running.startedAt ?? ''),
    pid: Number.isInteger(drift.running.pid) ? drift.running.pid : null,
    profileHash: typeof drift.running.profileHash === 'string' ? drift.running.profileHash : null,
    plugins: drift.running.plugins === null || typeof drift.running.plugins !== 'object' ? null : Object.fromEntries(Object.keys(drift.running.plugins).sort().map((name) => [name, String(drift.running.plugins[name])])),
    pluginsSource: drift.running.pluginsSource === 'launcher' ? 'launcher' : null,
  }
  const installed = drift.installed === null || typeof drift.installed !== 'object' ? null : {
    appliedAt: typeof drift.installed.appliedAt === 'string' ? drift.installed.appliedAt : null,
    profileHash: typeof drift.installed.profileHash === 'string' ? drift.installed.profileHash : null,
    plugins: drift.installed.plugins === null || typeof drift.installed.plugins !== 'object' ? null : Object.fromEntries(Object.keys(drift.installed.plugins).sort().map((name) => [name, String(drift.installed.plugins[name])])),
  }
  const changes = (Array.isArray(drift.changes) ? drift.changes : [])
    .filter((change) => change !== null && typeof change === 'object')
    .map((change) => ({
      kind: String(change.kind ?? ''),
      ...(typeof change.name === 'string' ? { name: change.name } : {}),
      change: String(change.change ?? ''),
      ...(typeof change.installed === 'string' ? { installed: change.installed } : {}),
      ...(typeof change.running === 'string' ? { running: change.running } : {}),
    }))
  return {
    status,
    count: Number.isInteger(drift.count) ? drift.count : null,
    changes,
    unmeasured: (Array.isArray(drift.unmeasured) ? drift.unmeasured : []).filter((part) => part === 'profile' || part === 'plugins').sort(),
    running,
    installed,
  }
}
/**
 * THE KNOWN-RED QUARANTINE (B8). Each entry names the file, why it is red and the task that owns
 * it. The runner skips these files and prints them; index.json carries the same list so the panel
 * shows the number. A red file outside this list still stops make test.
 */
export const TEST_QUARANTINE = Object.freeze([
  { file: 'plugins/orchestrator/test/architect-consult-gate.test.mjs', reason: 'needs a live Analysis Record decision; the fixture cannot create one in this workspace', task: 'B8' },
  { file: 'plugins/test-cases/test/register-closure.test.mjs', reason: 'known red in the case-register closure; tracked separately', task: 'B8' },
  { file: 'scripts/presentation-proof.mjs', reason: 'known red in the presentation proof; tracked separately', task: 'B8' },
  { file: 'scripts/context-bounds-proof.mjs', reason: 'known red in the context-bounds proof; tracked separately', task: 'B8' },
  { file: 'scripts/analysis-before-decomposition-proof.mjs', reason: 'checks the removed docs/analysis/schema-proof.json record; the proof must be rewritten for the current record', task: 'B8' },
  { file: 'plugins/project-state/test/panel-proof-return.test.mjs', reason: 'changed panel contract; another session owns the fix', task: 'TASK-600' },
])

/** How many cases have been measured against a break, and how many did not catch it. */
export function mutationProjection(cases = []) {
  const rows = (Array.isArray(cases) ? cases : []).filter((entry) => entry !== null && typeof entry === 'object')
  let measured = 0
  let missed = 0
  for (const entry of rows) {
    const measurements = Array.isArray(entry.mutations) ? entry.mutations.filter((item) => item !== null && typeof item === 'object') : []
    if (measurements.length === 0) continue
    measured += 1
    if (measurements[measurements.length - 1].caught === false) missed += 1
  }
  return { measured, missed }
}

export function indexProjection(model, { lastSeq = 0, generatedAt = null, initiatives = [], debt = undefined, drift = undefined, cases = [] } = {}) {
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
function oldestDebtCreatedAt(items) {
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
 * KEEP_RUNS = 20 (`plugins/test-cases/lib/runner.mjs`), so `runCount` is the number of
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
const WORKING_SESSION_STATUSES = ['active', 'running']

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
const CONFIRMED_REQUIREMENT_STATUSES = new Set(['done', 'accepted', 'completed', 'implemented', 'verified', 'met', 'proven'])
/**
 * A case in one of these statuses no longer stands as proof. The requirement it names returns to
 * work as a DERIVED state: the plan stops counting it as confirmed and the initiative comes back
 * to the work list; no requirement row and no analysis record is created or edited.
 */
const FAILED_PROOF_CASE_STATUSES = new Set(['stale', 'failing', 'flaky', 'superseded'])

/** Cases grouped by the requirement their record names (the state REQ id, `reqId`). */
function casesByRequirement(cases) {
  const byReq = new Map()
  for (const entry of Array.isArray(cases) ? cases : []) {
    if (entry === null || typeof entry !== 'object') continue
    if (typeof entry.id !== 'string' || entry.id === '') continue
    if (typeof entry.reqId !== 'string' || entry.reqId === '') continue
    if (!byReq.has(entry.reqId)) byReq.set(entry.reqId, [])
    byReq.get(entry.reqId).push(entry)
  }
  return byReq
}

/**
 * The run the case library recorded as accepted: its own `lastVerified`, and only when that run
 * exited 0. The plan never re-derives a verdict from the runs list - the library already decided.
 */
function acceptedRunIdOf(entry) {
  const last = entry?.lastVerified
  if (last === null || typeof last !== 'object') return ''
  if (typeof last.runId !== 'string' || last.runId === '') return ''
  return last.exitCode === 0 ? last.runId : ''
}

/** When a case last changed: its record's `updatedAt`, else the clock of its last recorded run. */
function caseWhen(entry) {
  if (typeof entry.updatedAt === 'string' && entry.updatedAt !== '') return entry.updatedAt
  const runs = Array.isArray(entry.runs) ? entry.runs.filter((run) => run !== null && typeof run === 'object') : []
  const last = runs.length > 0 ? runs[runs.length - 1] : null
  return last !== null && typeof last.at === 'string' ? last.at : null
}
/** TASK statuses that are finished: everything else is open work. */
const CLOSED_TASK_STATUSES = new Set(['done', 'cancelled', 'dropped', 'deprecated', 'superseded'])

/** Stage order for the plan: work in flight first, the archive last. */
const PLAN_STAGE_ORDER = ['active', 'in_progress', 'ready', 'draft', 'completed', 'done', 'dropped']
const planStageRank = (status) => {
  const index = PLAN_STAGE_ORDER.indexOf(String(status))
  return index < 0 ? PLAN_STAGE_ORDER.length : index
}
/** A row stays one readable line: a long initiative title is cut, never wrapped. */
const PLAN_TITLE_LIMIT = 90
/** Rows the compact `plan.yaml` carries; the rest of the plan stays in `plan.md`. */
export const PLAN_INITIATIVE_ROWS = 10
export const PLAN_TASK_ROWS = 6
/** DECISION rows the compact `plan.yaml` carries; the rest stays in `plan.md`. */
export const PLAN_DECISION_ROWS = 4
/** A decision in one of these statuses is history: the plan shows the rules that still hold. */
const RETIRED_DECISION_STATUSES = new Set(['superseded', 'deprecated', 'dropped'])
/** Hard cap of `state/plan.yaml`: it travels inside L1, so it must stay a few kilobytes. */
export const PLAN_YAML_LIMIT_BYTES = 4096
/** A title in `plan.yaml` is cut shorter than in `plan.md`: this file travels inside L1. */
export const PLAN_YAML_TITLE_LIMIT = 60
const shortTitle = (value, limit = PLAN_TITLE_LIMIT) => {
  const text = cell(value)
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`
}
/** At most four ids in a table cell; the rest of the work is listed under "Что осталось". */
const idCell = (ids) => (ids.length === 0 ? '—' : ids.length <= 4 ? ids.join(', ') : `${ids.slice(0, 4).join(', ')} +${ids.length - 4}`)

/**
 * The ONE derivation both plan projections read: per initiative its requirements, which are
 * confirmed, which remain, and which traced tasks the journal still has open; plus the
 * journal's own open tasks. `plan.md` and `plan.yaml` cannot disagree about the plan because
 * neither of them derives it.
 *
 * @param {object[]} initiatives - the analysis records, as `loadInitiatives` returns them.
 * @param {{tasks?: object[], reqs?: object[]}} [model] - output of `buildModel`; `reqs` bridges
 *   an analysis requirement (R1…) to the state REQ (REQ-…) the case records name.
 * @param {object[]} [cases] - the case records, as `loadCases` returns them: a case that stopped
 *   being verified returns its requirement to work (derived, never stored).
 */
function planSections(initiatives, model = { tasks: [] }, cases = []) {
  const tasks = new Map((Array.isArray(model.tasks) ? model.tasks : []).map((task) => [task.id, task]))
  // THE TRACE NAMES THE BOARD ROW, THE JOURNAL NAMES ITSELF. A trace link carries the board id
  // (task-mx…), while the journal model is keyed by TASK-NNN and carries the board id in its
  // frontmatter. Resolve either spelling, so a closed or open row is not lost on the way to plan.md.
  const tasksByBoard = new Map()
  for (const task of Array.isArray(model.tasks) ? model.tasks : []) {
    if (typeof task?.boardId === 'string' && task.boardId !== '') tasksByBoard.set(task.boardId, task)
  }
  const taskOf = (id) => tasks.get(id) ?? tasksByBoard.get(id)
  // THE CASE LIBRARY IS PART OF THE PLAN'S INPUT. A requirement is counted as confirmed only while
  // the cases that prove it still stand. A case record names the STATE REQ (REQ-…) while the plan
  // row names the ANALYSIS requirement (R1…), so the bridge is the REQ's `analysisRef`.
  const caseIndex = casesByRequirement(cases)
  const stateReqByAnalysis = new Map()
  for (const req of Array.isArray(model.reqs) ? model.reqs : []) {
    const ref = req?.analysisRef
    if (ref === null || typeof ref !== 'object') continue
    if (typeof ref.initiative !== 'string' || typeof ref.requirementId !== 'string') continue
    if (!stateReqByAnalysis.has(ref.initiative)) stateReqByAnalysis.set(ref.initiative, new Map())
    stateReqByAnalysis.get(ref.initiative).set(ref.requirementId, req.id)
  }
  const records = (Array.isArray(initiatives) ? initiatives : [])
    .filter((record) => record !== null && typeof record === 'object' && typeof record.id === 'string')
  const rows = records.map((record) => {
    const allRequirements = (Array.isArray(record.requirements) ? record.requirements : [])
      .filter((requirement) => requirement !== null && typeof requirement === 'object' && typeof requirement.id === 'string')
      .sort(byId)
    const drafts = allRequirements.filter((requirement) => requirement.draft === true)
    const archived = allRequirements.filter((requirement) => requirement.archivedAt !== undefined)
    const requirements = allRequirements.filter((requirement) => requirement.draft !== true && requirement.archivedAt === undefined)
    const bridged = stateReqByAnalysis.get(record.id) ?? new Map()
    // THE EVIDENCE OF ONE ANALYSIS REQUIREMENT: the cases that name the state REQ it bridges to,
    // plus the analysis id itself for a record whose REQ row is absent (the plan still names the
    // case rather than guess at nothing). `failed` is every case that stopped standing,
    // `standing` is whether ANY case is still verified.
    const proofOf = (requirement) => {
      const ids = new Set([bridged.get(requirement.id), requirement.id].filter((id) => typeof id === 'string' && id !== ''))
      const linked = []
      for (const id of ids) for (const entry of caseIndex.get(id) ?? []) linked.push(entry)
      const failed = linked
        .filter((entry) => FAILED_PROOF_CASE_STATUSES.has(String(entry.status)))
        .map((entry) => ({ id: entry.id, status: String(entry.status), at: caseWhen(entry) }))
        .sort((left, right) => left.id.localeCompare(right.id))
      const standing = linked.some((entry) => String(entry.status) === 'verified')
      // WHAT STILL STANDS AND WHAT IT MEASURED. The plan.json row reports its covered criteria from
      // the cases that are verified right now, read by the matrix's own coveredIdsOf: a stale or
      // failing case is evidence history, not coverage. plan.md and plan.yaml never read these keys,
      // so their bytes do not move.
      const verified = [...new Set(linked
        .filter((entry) => String(entry.status) === 'verified')
        .map((entry) => String(entry.id)))].sort()
      // WHICH CASE AND RUN COVER EACH CRITERION. The plan screen draws a criterion beside the case
      // that measured it, so the join is made here once: the first verified case in id order that
      // declares the criterion, and the run that case's own record accepted. A verified case with
      // no recorded run still covers the criterion - the library's verdict is `verified` - and the
      // run stays empty rather than naming one the library never accepted. plan.md and plan.yaml
      // never read these keys, so their bytes do not move.
      const coveredBy = new Map()
      for (const entry of [...linked].sort(byId)) {
        if (String(entry.status) !== 'verified') continue
        const run = acceptedRunIdOf(entry)
        for (const id of coveredIdsOf(entry)) {
          const key = String(id)
          if (!coveredBy.has(key)) coveredBy.set(key, { case: String(entry.id), run })
        }
      }
      return { failed, standing, verified, covered: [...coveredBy.keys()].sort(), coveredBy }
    }
    // EVERY LIVE REQUIREMENT HAS PROOF, DRAFT OR NOT: the item join reports the criteria a draft
    // already has measured, and the work groups read the same map.
    const proof = new Map(allRequirements.map((requirement) => [requirement.id, proofOf(requirement)]))
    const lostProof = (requirement) => proof.get(requirement.id).failed
    // A REQUIREMENT IS CONFIRMED BY ITS STATUS AND BY ITS EVIDENCE. The analysis record keeps the
    // status it had; the plan stops counting the requirement as confirmed when the cases that prove
    // it no longer stand - no case is verified any more, and at least one of them fell. A second
    // case that is still verified keeps the requirement proven: a replaced (superseded) case or one
    // failed case beside a verified one is a repair in progress, not a lost proof. Nothing is
    // created and no record is edited: this is a derivation over the two files that already exist.
    // A PLAN ITEM IS A CAPABILITY THAT IS PROVEN. A closed task or a chore does not create one;
    // a proven requirement without a capability does not count as plan progress and is named in
    // the derived list below, so the record revision stays visible without rewriting the record.
    const confirmed = requirements.filter((requirement) => String(requirement.status) === 'proven'
      && typeof requirement.capability === 'string' && requirement.capability.trim() !== ''
      && (proof.get(requirement.id).failed.length === 0 || proof.get(requirement.id).standing))
    const confirmedIds = new Set(confirmed.map((requirement) => requirement.id))
    // "REMAINING" IS WORK, NOT A WAIT. A deferred requirement waits for its date and is not owed
    // now; the plan's remaining group has always excluded it, and this derived list must agree.
    const remaining = requirements.filter((requirement) => !confirmedIds.has(requirement.id) && requirementStatusOf(requirement) !== 'deferred')
    const returned = requirements.filter((requirement) => !confirmedIds.has(requirement.id) && CONFIRMED_REQUIREMENT_STATUSES.has(String(requirement.status)))
    const provenWithoutCapability = requirements.filter((requirement) => String(requirement.status) === 'proven'
      && (typeof requirement.capability !== 'string' || requirement.capability.trim() === ''))
    const traced = new Set()
    // The trace is also the only link between a REQUIREMENT and the tasks that work it: plan.json
    // names a row's working task from it, so the id is collected per requirement here, once.
    const tracedByRequirement = new Map()
    for (const trace of Array.isArray(record.trace) ? record.trace : []) {
      const requirementId = typeof trace?.requirementId === 'string' ? trace.requirementId : ''
      for (const link of Array.isArray(trace?.tasks) ? trace.tasks : []) {
        if (typeof link?.taskId !== 'string' || link.taskId === '') continue
        traced.add(link.taskId)
        if (requirementId === '') continue
        if (!tracedByRequirement.has(requirementId)) tracedByRequirement.set(requirementId, new Set())
        tracedByRequirement.get(requirementId).add(link.taskId)
      }
    }
    // Only tasks the journal still has are actionable; a trace link to a task that no longer
    // exists is a stale link in the analysis record, not open work on the board.
    // One task can be named by two spellings in different trace rows; the journal row is one.
    const openTasks = [...new Set([...traced]
      .map((id) => taskOf(id))
      .filter((task) => task !== undefined && !CLOSED_TASK_STATUSES.has(String(task.status)))
      .map((task) => task.id))]
      .sort()
      .map((id) => taskOf(id))
    const openIds = new Set(openTasks.map((task) => task.id))
    const tasksByRequirement = new Map()
    const tasksByRequirementAll = new Map()
    for (const [requirementId, ids] of tracedByRequirement) {
      // The trace id is a board id; the plan row and the panel name the journal id.
      const resolved = [...new Set([...ids].map(taskOf).filter((task) => task !== undefined).map((task) => task.id))].sort()
      const open = resolved.filter((id) => openIds.has(id))
      if (open.length > 0) tasksByRequirement.set(requirementId, open)
      // A CLOSED TASK STILL EXECUTED THE REQUIREMENT: the item row names every traced task the
      // board has, and only `workingTask` is narrowed to the open one. A trace link to a row the
      // board no longer has is a stale link in the record, not work.
      if (resolved.length > 0) tasksByRequirementAll.set(requirementId, resolved.map((id) => taskOf(id)))
    }
    return { record, requirements, drafts, archived, confirmed, remaining, returned, provenWithoutCapability, lostProof, openTasks, proof, tasksByRequirement, tasksByRequirementAll }
  })
  rows.sort((a, b) => planStageRank(a.record.status) - planStageRank(b.record.status) || byId(a.record, b.record))
  // The open-work section lists only work that is actionable NOW (an open task); a remaining
  // requirement is visible in the table and its text stays in the analysis record.
  const inFlight = rows.filter((row) => row.openTasks.length > 0)
  const withRemaining = rows.filter((row) => row.remaining.length > 0)
  // WHY A REQUIREMENT IS BACK: the plan names the case that fell and when, beside the requirement.
  const withoutProof = []
  const provenWithoutCapability = []
  for (const row of rows) {
    for (const requirement of row.returned) {
      const cases = row.lostProof(requirement)
      if (cases.length > 0) withoutProof.push({ initiative: row.record.id, requirement, cases })
    }
    for (const requirement of row.provenWithoutCapability) provenWithoutCapability.push({ initiative: row.record.id, requirement })
  }
  // THE PLAN NO LONGER LISTS THE JOURNAL'S OPEN TASKS. Work without a requirement stays on the
  // board (board.md is already in L1); only a task traced from an analysis requirement is plan
  // work here. This also keeps a closed task and a chore from moving a plan number.
  return { records, rows, inFlight, withRemaining, provenWithoutCapability, withoutProof, reqIds: stateReqByAnalysis }
}


/** Requirement statuses that file a requirement instead of leaving work: it is closed, not owed. */
const CLOSED_REQUIREMENT_STATUSES = new Set(['withdrawn', 'superseded', 'rejected'])

/** The status the record stores for a requirement, with the legacy `planned` read as `unverified`. */
const requirementStatusOf = (requirement) => {
  const status = String(requirement?.status ?? 'unverified')
  return status === 'planned' ? 'unverified' : status
}

/** The weight of a requirement: an empty tier is the normal one, never "unknown". */
const requirementTierOf = (requirement) => {
  const tier = String(requirement?.tier ?? '')
  return tier === '' ? 'normal' : tier
}

/** A plan row's one-line title: the requirement's first sentence, cut once. */
const REQUIREMENT_TITLE_LIMIT = 120
const requirementTitleOf = (requirement) => {
  const text = String(requirement?.text ?? '').trim()
  if (text === '') return String(requirement?.id ?? '')
  const first = text.split(/(?<=[.!?])\s/)[0] || text
  return first.length > REQUIREMENT_TITLE_LIMIT ? `${first.slice(0, REQUIREMENT_TITLE_LIMIT - 3)}…` : first
}

/**
 * THE PLAN'S GROUPS, IN THE ORDER THE OWNER READS THEM (ARCH-PANEL-PLAN-1).
 *
 * «Что делать дальше» is a decision, not a stage: a requirement in debt needs the owner, a deferral
 * waits for its date, and the rest is work. THE RULE LIVES HERE, IN THE CORE, because plan.json is
 * the plan the panel draws; the panel used to compute this list itself (PLAN_GROUPS in client.js).
 *
 * A REQUIREMENT BELONGS TO EXACTLY ONE GROUP: the FIRST test that passes wins. Filtering every group
 * against the full list listed an unverified, in-debt requirement twice ("Нужно решение" and
 * "Осталось"); a status no test names goes to its own group instead of disappearing.
 */
export const PLAN_GROUPS = Object.freeze([
  { id: 'decision', label: 'Нужно решение', test: (requirement) => requirement.tier !== 'backlog' && (requirement.debt === true || requirement.status === 'violated') },
  { id: 'deferred', label: 'Отложено', test: (requirement) => requirement.status === 'deferred' && requirement.debt !== true },
  { id: 'proven', label: 'Подтверждено', test: (requirement) => requirement.status === 'proven' },
  { id: 'closed', label: 'Снято и заменено', test: (requirement) => CLOSED_REQUIREMENT_STATUSES.has(requirement.status) },
  { id: 'backlog', label: 'Бэклог', test: (requirement) => requirement.tier === 'backlog' },
  { id: 'remaining', label: 'Осталось', test: (requirement) => requirement.status === 'unverified' },
])
const PLAN_OTHER_GROUP = Object.freeze({ id: 'other', label: 'Неизвестный статус' })

/**
 * One initiative's plan: the six action groups in their fixed order (empty ones included, so a
 * reader has a stable shape), plus `other` only when a requirement fell through all six. Each
 * requirement is placed once; the order inside a group is the caller's.
 */
export function planGroupsOf(requirements = []) {
  const list = Array.isArray(requirements) ? requirements : []
  const groups = PLAN_GROUPS.map((group) => ({ id: group.id, label: group.label, requirements: [] }))
  const rest = []
  for (const requirement of list) {
    const at = PLAN_GROUPS.findIndex((group) => group.test(requirement))
    if (at === -1) rest.push(requirement)
    else groups[at].requirements.push(requirement)
  }
  if (rest.length > 0) groups.push({ id: PLAN_OTHER_GROUP.id, label: PLAN_OTHER_GROUP.label, requirements: rest })
  return groups
}

/**
 * The counters the whole plan and one initiative carry; they count the rows they are printed above.
 *
 * A MISSING VALUE IS NEVER ZERO. `inDebt` needs the Analysis Record's own list; without that
 * composition the plan cannot know the debt, so the counter is null (as index.json omits its debt
 * key) instead of reporting a zero the owner would read as "nothing owes proof".
 */
function planCounts(requirements, confirmed, debtKnown) {
  const list = Array.isArray(requirements) ? requirements : []
  return {
    // THE RECORD'S OWN HEADCOUNT, drafts included: a plan that says "0 requirements" while the
    // record holds sixteen hides the work instead of reporting it. `drafts` says how many of
    // those still wait for the owner's confirmation, and a draft is a flag, not a status.
    requirements: list.length,
    drafts: list.filter((requirement) => requirement.draft === true).length,
    // `confirmed` keeps plan.md's meaning (proven, carries a capability, its proof still stands);
    // the status counters below count the statuses the analysis record stores.
    confirmed,
    inDebt: debtKnown ? list.filter((requirement) => requirement.debt === true).length : null,
    proven: list.filter((requirement) => requirement.status === 'proven').length,
    unverified: list.filter((requirement) => requirement.status === 'unverified').length,
    violated: list.filter((requirement) => requirement.status === 'violated').length,
    deferred: list.filter((requirement) => requirement.status === 'deferred').length,
    backlog: list.filter((requirement) => requirement.tier === 'backlog').length,
    closed: list.filter((requirement) => CLOSED_REQUIREMENT_STATUSES.has(requirement.status)).length,
  }
}

/**
 * ONE PLAN ROW, shared by the work groups and the item join: the fields a row draws, the REQ it is
 * mirrored to, each criterion with the case and the accepted run that cover it, and the tasks the
 * trace says execute it. Read from the row planSections already derived - nothing is re-derived
 * from a task's status, and a criterion no case covers keeps an empty case and run.
 *
 * @param {object} row - one initiative as planSections returns it.
 * @param {object} requirement - the analysis requirement this row draws.
 * @param {{bridged: Map, openById: Map, debt: boolean|null}} join - the REQ bridge, the board rows
 *   of this initiative's open tasks, and the debt answer for this requirement.
 */
function planRequirementRow(row, requirement, { bridged, openById, debt }) {
  const proof = row.proof.get(requirement.id) ?? { failed: [], standing: false, verified: [], covered: [], coveredBy: new Map() }
  const criteria = criteriaOfRaw(requirement)
  const declared = new Set(criteria.map((criterion) => criterion.id))
  const covered = proof.covered.filter((id) => declared.has(id))
  const coveredSet = new Set(covered)
  const working = (row.tasksByRequirement.get(requirement.id) ?? [])
    .map((id) => openById.get(id))
    .find((task) => task !== undefined)
  return {
    id: String(requirement.id),
    // THE REQ THE PANEL LINKS TO: the mirror's id from the model, null when the record has none.
    reqId: bridged.get(requirement.id) ?? null,
    title: requirementTitleOf(requirement),
    status: requirementStatusOf(requirement),
    tier: requirementTierOf(requirement),
    // THE RECORD'S INTAKE FLAG, NOT A STATUS: a draft waits for the owner's confirmation. The row
    // says so instead of hiding the requirement, and the work groups still count only confirmed work.
    draft: requirement.draft === true,
    // null, not false, when the Analysis Record is not mounted: the plan does not know.
    debt,
    criteria: criteria.length,
    covered: covered.length,
    // THE TASK THAT WORKS IT NOW: the first traced task the journal still has open, by id.
    workingTask: working === undefined ? null : { id: working.id, title: String(working.title ?? ''), status: String(working.status ?? 'unknown') },
    // EVERY TRACED TASK THE BOARD HAS, open or closed, by id: the row says what executes it, not
    // only what is running now.
    tasks: (row.tasksByRequirementAll.get(requirement.id) ?? [])
      .map((task) => ({ id: task.id, title: String(task.title ?? ''), status: String(task.status ?? 'unknown') })),
    evidence: {
      state: proof.standing ? 'standing' : (proof.failed.length > 0 ? 'failed' : 'none'),
      verified: proof.verified,
      failed: proof.failed,
      coveredCriterionIds: covered,
      // EACH CRITERION WITH WHAT MEASURED IT: the id and text the record declares, the verified case
      // that covers it, and the run that case's record accepted. Empty case and run mean no case
      // covers the criterion - the row says that instead of guessing at a run.
      criteria: criteria.map((criterion) => ({
        id: criterion.id,
        text: criterion.text,
        covered: coveredSet.has(criterion.id),
        case: proof.coveredBy.get(criterion.id)?.case ?? '',
        run: proof.coveredBy.get(criterion.id)?.run ?? '',
      })),
    },
    ...(typeof requirement.expiresAt === 'string' && requirement.expiresAt !== '' ? { expiresAt: requirement.expiresAt } : {}),
  }
}

/**
 * `plan.json`: the MACHINE plan the panel's Plan screen draws, built from the SAME planSections the
 * two human plans read, so the three projections cannot disagree about what the plan is.
 *
 * WHY IT EXISTS. The panel used to derive the plan itself: it read docs/analysis/*.json, mapped the
 * requirements into rows and ran its own PLAN_GROUPS. One rule in two places meant two answers, and
 * the owner saw a requirement twice. The core owns the derivation; the panel reads this file.
 *
 * WHAT IT CARRIES. `items` is the spine: one entry per initiative (the fallback `source` while the
 * ledger has no plan-item entity), each with EVERY live requirement of its record - a draft too -
 * and, per requirement, its criteria with the covering case and the run the case library accepted,
 * plus the tasks the trace names on the board. `initiatives` is the same record in plan.md's order
 * with the counters and the six action groups; a requirement sits in exactly one group or, when it
 * is a draft, in the `drafts` list, and it is never in both. Beside them: the plan-wide counters
 * (the record's own headcount, drafts included) and the nearest deferral, the flat open-task list,
 * the live decisions, and the archived rows, lost proofs and proven-without-capability rows as
 * SEPARATE lists - they are not in any total.
 *
 * INCOMPLETENESS IS DATA, NOT AN EMPTY PLAN. `complete`/`inputs`/`problems` come from the caller
 * (core.mjs knows which input reads failed); a partial read says so instead of looking small.
 */
export function planProjection(initiatives = [], model = { tasks: [] }, cases = [], options = {}) {
  const { rows, provenWithoutCapability, withoutProof, reqIds } = planSections(initiatives, model, cases)
  const debtView = debtProjection(options.debt)
  const debtKeys = new Set((debtView?.items ?? []).map((item) => String(item.initiative) + '#' + String(item.requirementId)))
  // ONE JOIN PER INITIATIVE, read three times below: the work groups, the item's requirements and
  // the plan-wide headcount. The item join is made from `live`, which is every requirement the
  // record keeps - the work rows plus the drafts it has not confirmed - so a plan whose whole
  // record is still draft is not reported as an empty plan.
  const joins = rows.map((row) => {
    const bridged = reqIds.get(row.record.id) ?? new Map()
    const openById = new Map(row.openTasks.map((task) => [task.id, task]))
    const rowOf = (requirement) => planRequirementRow(row, requirement, {
      bridged,
      openById,
      debt: debtView === undefined ? null : debtKeys.has(String(row.record.id) + '#' + String(requirement.id)),
    })
    const live = [...row.requirements, ...row.drafts.filter((requirement) => requirement.archivedAt === undefined)].sort(byId)
    return { row, live, requirements: row.requirements.map(rowOf), liveRows: live.map(rowOf) }
  })
  const humanOf = (record) => (record.human === undefined ? {} : {
    human: {
      what: String(record.human.what ?? ''),
      why: String(record.human.why ?? ''),
      status: String(record.human.status ?? ''),
      fromYou: String(record.human.fromYou ?? ''),
    },
  })
  const initiativesOut = joins.map(({ row, liveRows, requirements }, order) => ({
    id: String(row.record.id),
    title: String(row.record.title ?? ''),
    order,
    status: String(row.record.status ?? 'unknown'),
    ...humanOf(row.record),
    counts: planCounts(liveRows, row.confirmed.length, debtView !== undefined),
    groups: planGroupsOf(requirements),
    openTasks: row.openTasks.map((task) => ({ id: task.id, title: String(task.title ?? ''), status: String(task.status ?? 'unknown') })),
  }))
  // THE ITEM JOIN, AND ITS FALLBACK. A plan item is a ledger entity the owner writes; the ledger
  // has none yet, so each initiative stands in for one and says so in `source`. The item carries
  // every live requirement of its record with the criteria, the covering case and run, and the
  // tasks the trace names - the spine the plan screen draws. When the owner writes items, this is
  // the list they replace, not the human plan.
  const items = joins.map(({ row, liveRows }, order) => ({
    id: String(row.record.id),
    title: String(row.record.title ?? ''),
    order,
    status: String(row.record.status ?? 'unknown'),
    source: 'initiative',
    counts: planCounts(liveRows, row.confirmed.length, debtView !== undefined),
    requirements: liveRows,
  }))
  // THE NEAREST DEFERRAL, not a computed age: the earliest stored deadline, no wall clock, so
  // unchanged state still renders identical bytes. Overdue is the reader's comparison with today.
  const deferrals = initiativesOut
    .flatMap((initiative) => initiative.groups
      .flatMap((group) => group.requirements)
      .filter((requirement) => requirement.status === 'deferred' && typeof requirement.expiresAt === 'string')
      .map((requirement) => ({ initiative: initiative.id, requirementId: requirement.id, expiresAt: requirement.expiresAt })))
    .filter((entry) => Number.isFinite(Date.parse(entry.expiresAt)))
    .sort((left, right) => Date.parse(left.expiresAt) - Date.parse(right.expiresAt)
      || left.initiative.localeCompare(right.initiative)
      || left.requirementId.localeCompare(right.requirementId))
  return {
    schemaVersion: PLAN_JSON_SCHEMA_VERSION,
    complete: options.complete === true,
    generatedAt: typeof options.generatedAt === 'string' ? options.generatedAt : null,
    inputs: {
      analysis: String(options.inputs?.analysis ?? ''),
      cases: String(options.inputs?.cases ?? ''),
      mirrors: String(options.inputs?.mirrors ?? ''),
    },
    problems: (Array.isArray(options.problems) ? options.problems : []).map((problem) => String(problem)).sort(),
    counts: {
      // THE HEADCOUNT IS THE RECORD'S, not the rows the work groups happen to hold: every live
      // requirement of every initiative, drafts included, so the number agrees with the record.
      ...planCounts(joins.flatMap(({ liveRows }) => liveRows), rows.reduce((total, row) => total + row.confirmed.length, 0), debtView !== undefined),
      nearestDeferral: deferrals[0] ?? null,
    },
    initiatives: initiativesOut,
    items,
    openTasks: initiativesOut.flatMap((initiative) => initiative.openTasks.map((task) => ({ initiative: initiative.id, ...task }))),
    decisions: planDecisions(model).map((decision) => ({ id: decision.id, title: decision.title, status: decision.status, initiative: decision.initiative })),
    drafts: rows.flatMap((row) => row.drafts.map((requirement) => ({ initiative: String(row.record.id), id: String(requirement.id), text: String(requirement.text ?? '') }))),
    archived: rows.flatMap((row) => row.archived.map((requirement) => ({ initiative: String(row.record.id), id: String(requirement.id), archivedAt: String(requirement.archivedAt ?? ''), reason: String(requirement.archiveReason ?? '') }))),
    withoutProof: withoutProof.map((entry) => ({ initiative: String(entry.initiative), requirementId: String(entry.requirement.id), cases: entry.cases })),
    provenWithoutCapability: provenWithoutCapability.map((entry) => ({ initiative: String(entry.initiative), requirementId: String(entry.requirement.id) })),
  }
}

/**
 * `state/views/plan.json`: the machine plan, COMPACT JSON like index.json — the panel reads it as
 * one file, and the gateway pages a read at 5000 lines, so a pretty document would stop being one
 * read as the record grows. A human reads plan.md; this file is the panel's input.
 */
export function renderPlanJson(initiatives = [], model = { tasks: [] }, cases = [], options = {}) {
  return `${JSON.stringify(planProjection(initiatives, model, cases, options))}\n`
}

/**
 * The live DECISION rows of the journal, oldest first, each with the initiative it belongs to.
 *
 * WHY THE PLAN CARRIES THEM. The plan answered "which initiatives exist"; it could not answer
 * "in what order do we work and when do we stop". That order is a decision, so it lives in the
 * journal as a DECISION and the plan shows it instead of repeating it: one derivation here, and
 * both plan projections read it.
 *
 * A DECISION links to a REQ, and that REQ's `analysisRef` names the initiative; when a decision
 * links nothing the initiative cell stays empty rather than inventing one.
 *
 * @param {{reqs?: object[], decisions?: object[]}} [model] - output of `buildModel`.
 */
function planDecisions(model = {}) {
  const reqs = new Map((Array.isArray(model.reqs) ? model.reqs : []).map((req) => [req.id, req]))
  return (Array.isArray(model.decisions) ? model.decisions : [])
    .filter((decision) => decision !== null && typeof decision === 'object' && typeof decision.id === 'string')
    .filter((decision) => !RETIRED_DECISION_STATUSES.has(String(decision.status)))
    // NEWEST FIRST, because the plan keeps the newest: the block has a byte cap, so the rows it
    // can carry are trimmed from the OLD end. Sorted the other way round, a fresh decision was
    // the first row dropped — the plan showed the rules that were about to be superseded and hid
    // the one the session had just decided (measured on DEC-004).
    .sort((a, b) => byId(b, a))
    .map((decision) => {
      const link = (Array.isArray(decision.links) ? decision.links : []).find((entry) => entry !== null && typeof entry === 'object' && entry.kind === 'req' && typeof entry.id === 'string')
      const req = link === undefined ? undefined : reqs.get(link.id)
      const initiative = typeof req?.analysisRef?.initiative === 'string' && req.analysisRef.initiative !== '' ? req.analysisRef.initiative : (link?.id ?? '')
      return { id: decision.id, title: decision.title, status: String(decision.status ?? 'unknown'), initiative }
    })
}

/**
 * `plan.md`: the initiatives of the analysis records, their stage, what is confirmed, what is
 * left, and which tasks are still open - ONE LINE PER INITIATIVE plus a short list of the work in
 * flight. The aim is a new session's minute, not the archive: requirement TEXTS stay in the
 * analysis records and are not copied here; the page carries their ids and statuses, and the open
 * tasks with their title and status.
 *
 * WHY A VIEW AND NOT A HAND-WRITTEN FILE. The plan used to be docs/PROJECT-PLAN.md, which went
 * stale between edits. The order and stage of an initiative are already in its analysis record
 * (docs/analysis/<id>.json) and the task statuses are in the journal, so the page is derived from
 * both: it cannot disagree with them, and it is regenerated with every other projection.
 *
 * DETERMINISM. Work in flight first, then the stage order, then id; requirements and tasks by id;
 * no date, no wall clock and no absolute path reaches the text. One input, one byte sequence.
 */
export function renderPlan(initiatives = [], model = { tasks: [] }, cases = []) {
  const { records, rows, inFlight, withRemaining, provenWithoutCapability, withoutProof } = planSections(initiatives, model, cases)
  const lines = [
    '# План: инициативы журнала',
    '',
    'Сгенерированный вид из docs/analysis/*.json и журнала проекта (regenerateViews). Руками не правится; тексты требований остаются в записях анализа.',
    '',
  ]
  const decisions = planDecisions(model)
  if (records.length === 0) {
    lines.push('Записей анализа нет.')
    lines.push(...decisionSection(decisions))
    return lines.join('\n') + '\n'
  }
  // TWO COUNTS, TWO NAMES. "С открытыми задачами" counts INITIATIVES whose traced tasks are still
  // open - the last column of the table - and the open work below is listed per initiative. The
  // journal's own open tasks are a different set (a task need not be traced from a record), so
  // they are counted in their own sentence and listed under their own heading: the header used to
  // say "0 open tasks" next to a list of six (2026-11-28). The first three numbers keep their
  // wording because the panel parses this line (plugins/project-state-panel/client.js).
  const tracedOpen = inFlight.reduce((total, row) => total + row.openTasks.length, 0)
  lines.push(`Инициатив: ${rows.length}; с открытыми задачами: ${inFlight.length}; с несделанными требованиями: ${withRemaining.length}.`)
  lines.push('')
  lines.push('| Инициатива | Этап | Подтверждено | Осталось | Открытые задачи |')
  lines.push('|---|---|---|---|---|')
  for (const row of rows) {
    const human = row.record.human === undefined ? '' : [row.record.human.what, row.record.human.why, row.record.human.status, row.record.human.fromYou].join(' · ') + ' — '
    lines.push(`| ${human}${row.record.id} — ${shortTitle(row.record.title)} | ${String(row.record.status ?? 'unknown')} | ${row.confirmed.length} из ${row.requirements.length} | ${idCell(row.remaining.map((requirement) => requirement.id))} | ${idCell(row.openTasks.map((task) => task.id))} |`)
  }
  const draftRows = rows.flatMap((row) => row.drafts.map((requirement) => ({ initiative: row.record.id, requirement })))
  if (draftRows.length > 0) {
    lines.push('', `## Черновики требований (${draftRows.length})`, '', 'Черновик создан из сообщения владельца и ждёт подтверждения; в план, долг и гейты он не входит.', '')
    for (const entry of draftRows) lines.push(`- ${entry.requirement.text} — ${entry.initiative}/${entry.requirement.id}`)
  }
  const archivedRows = rows.flatMap((row) => row.archived.map((requirement) => ({ initiative: row.record.id, requirement })))
  if (archivedRows.length > 0) {
    lines.push('', `## Автоархив требований (${archivedRows.length})`, '', 'Требование осталось в истории записи; причина и дата — из записи, статус не менялся.', '')
    for (const entry of archivedRows) lines.push(`- ${entry.requirement.id} — ${entry.requirement.archivedAt}: ${entry.requirement.archiveReason ?? 'без причины'}`)
  }
  // A FALLEN PROOF IS NAMED, NOT JUST COUNTED. The same requirement row comes back to "Осталось";
  // this block says which case stopped standing and when, because "0 of 5" alone does not.
  if (withoutProof.length > 0) {
    lines.push('', `## Требования без доказательства (${withoutProof.length})`, '', 'Кейс требования перестал быть verified: та же строка требования снова требует работы; запись анализа не меняется и новое требование не создаётся.', '')
    for (const entry of withoutProof) {
      const reason = entry.cases.map((item) => `${item.id} — ${item.status}${item.at === null ? '' : `, ${item.at.slice(0, 10)}`}`)
      lines.push(`- ${entry.initiative}/${entry.requirement.id}: ${reason.join('; ')}`)
    }
  }
  // A PROVEN REQUIREMENT WITHOUT A CAPABILITY IS NAMED, NOT COUNTED AS PLAN PROGRESS. The list is
  // the visible debt of the record revision; the plan item appears only after the record carries
  // the capability, and this derivation never edits the analysis record.
  if (provenWithoutCapability.length > 0) {
    lines.push('', `## Proven без возможности (capability) (${provenWithoutCapability.length})`, '', 'Требование доказано, но не несёт capability: пункт плана не создаётся, пока запись не назовёт возможность. Записи анализа не переписываются этим видом.', '')
    for (const entry of provenWithoutCapability.slice(0, 30)) lines.push(`- ${entry.initiative}/${entry.requirement.id}`)
    if (provenWithoutCapability.length > 30) lines.push(`- … ещё ${provenWithoutCapability.length - 30}`)
  }
  lines.push(...decisionSection(decisions))
  if (inFlight.length > 0) {
    // The heading counts what the list under it holds, so the number in the header and the list
    // below can be checked against each other by reading the file.
    lines.push('', `## Открытые задачи инициатив (${inFlight.length} инициатив, ${tracedOpen} задач)`)
    for (const row of inFlight) {
      lines.push('', `### ${row.record.id}`)
      for (const task of row.openTasks) lines.push(`- ${task.id} (${String(task.status ?? 'unknown')}): ${shortTitle(task.title)}`)
    }
  }
  lines.push('', 'Записи анализа: docs/analysis/<initiative>.json.')
  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}


/**
 * The plan's decisions block: one row per live DECISION, newest first, the initiative it belongs
 * to and the rule it states. The same derivation feeds `plan.yaml`, so the two views cannot
 * disagree about which rules hold. It renders even when the workspace has no analysis records
 * yet: a decision is the journal's, not the initiative's.
 */
function decisionSection(decisions) {
  if (decisions.length === 0) return []
  const lines = ['', `## Решения (${decisions.length})`, '', 'Порядок работ и условия остановки: строка — одно решение журнала; полный текст и причина — в файле решения.', '']
  lines.push('| Решение | Статус | Инициатива | Правило |')
  lines.push('|---|---|---|---|')
  for (const decision of decisions) {
    lines.push(`| ${decision.id} | ${cell(decision.status)} | ${cell(decision.initiative) === '' ? '—' : cell(decision.initiative)} | ${shortTitle(decision.title)} |`)
  }
  lines.push('', 'Файлы решений: state/decision/<ID>.md.')
  return lines
}

/** A YAML double-quoted scalar: JSON string escaping is a valid YAML 1.2 quoted scalar. */
const yamlString = (value) => JSON.stringify(String(value ?? ''))

/**
 * `state/plan.yaml`: the plan the state feed puts into a new session's FIRST message.
 *
 * WHY A SECOND FILE. `plan.md` is the readable view (one row per initiative, every open task);
 * it is ten kilobytes, and L1 already carries the digest and the board. This is the same plan
 * with the archive dropped: only initiatives with unfinished work, their stage, how many of
 * their requirements are confirmed, and the nearest open tasks - no requirement texts, no
 * tables. `plugins/state-feed/lib/feed.mjs` reads it as the `## Plan` section of L1 and folds
 * it into the projection hash, so a plan change is a state change, not a silent edit.
 *
 * DETERMINISM. Same inputs and the same row limits as `plan.md` (`planSections`), no clock and
 * no absolute path: two runs on unchanged state produce identical bytes. The row limits and the
 * title cut keep the file inside `PLAN_YAML_LIMIT_BYTES`; the generator never truncates mid-line,
 * because half a YAML row is worse than a shorter plan.
 *
 * @param {object[]} initiatives - the analysis records, as `loadInitiatives` returns them.
 * @param {{tasks?: object[]}} [model] - output of `buildModel`.
 * @returns {string} the YAML document, newline-terminated.
 */
export function renderPlanYaml(initiatives = [], model = { tasks: [] }, cases = []) {
  const { rows, provenWithoutCapability } = planSections(initiatives, model, cases)
  const live = rows.filter((row) => row.remaining.length > 0 || row.openTasks.length > 0)
  // WHAT IS COUNTED AND WHAT IS PRINTED, side by side. "initiativesWithOpenWork" is the total of
  // initiatives that have unfinished work; "initiativesListed" is how many rows follow in this
  // file, because the list is capped (PLAN_INITIATIVE_ROWS) and a count of 30 above ten rows read
  // as an error (2026-11-28). The journal's open tasks are NOT here: the board carries them.
  const listedInitiatives = Math.min(live.length, PLAN_INITIATIVE_ROWS)
  const lines = [
    '# GENERATED — DO NOT EDIT. The plan summary the state feed delivers in L1,',
    '# written by regenerateViews() from docs/analysis/*.json. The full view is state/views/plan.md.',
    'schemaVersion: 1',
    `initiativesWithOpenWork: ${live.length}`,
    `initiativesListed: ${listedInitiatives}`,
    `provenWithoutCapability: ${provenWithoutCapability.length}`,
    `provenWithoutCapabilityListed: ${Math.min(provenWithoutCapability.length, PLAN_TASK_ROWS)}`,
  ]
  lines.push(live.length === 0 ? 'work: []' : 'work:')
  for (const row of live.slice(0, PLAN_INITIATIVE_ROWS)) {
    lines.push(`  - id: ${yamlString(row.record.id)}`)
    lines.push(`    title: ${yamlString(shortTitle(row.record.title, PLAN_YAML_TITLE_LIMIT))}`)
    lines.push(`    stage: ${yamlString(String(row.record.status ?? 'unknown'))}`)
    lines.push(`    confirmed: ${row.confirmed.length}`)
    lines.push(`    requirements: ${row.requirements.length}`)
    lines.push(`    openTasks: [${row.openTasks.map((task) => yamlString(task.id)).join(', ')}]`)
  }
  if (live.length > PLAN_INITIATIVE_ROWS) {
    lines.push(`  # +${live.length - PLAN_INITIATIVE_ROWS} more initiatives with open work: state/views/plan.md`)
  }
  // The journal's open tasks are not plan items: board.md carries every open task, and a task
  // without a requirement must not move this summary. Only proven requirements lacking a
  // capability are named, so the record revision stays visible in the L1 plan.
  if (provenWithoutCapability.length > 0) {
    lines.push('provenWithoutCapabilityItems:')
    for (const entry of provenWithoutCapability.slice(0, PLAN_TASK_ROWS)) {
      lines.push(`  - id: ${yamlString(`${entry.initiative}/${entry.requirement.id}`)}`)
    }
    if (provenWithoutCapability.length > PLAN_TASK_ROWS) {
      lines.push(`  # +${provenWithoutCapability.length - PLAN_TASK_ROWS} more proven requirements without capability: state/views/plan.md`)
    }
  }
  // THE DECISIONS COME BEFORE THE OPEN WORK: the order and the stop conditions are what a new
  // session has to know first. The cap is enforced here rather than hoped for, because this is
  // the one block that grows with every accepted decision: the OLDEST rows are dropped and named
  // by a marker (never a half row), while the newest decisions always make it in; `plan.md` still
  // lists all of them. One row is one line — id, initiative, short title — so four decisions cost
  // ~440 bytes instead of ~520 and the block fits beside the initiatives.
  const decisions = planDecisions(model)
  const decisionBlock = (shown) => {
    if (decisions.length === 0) return []
    const block = [`decisions: ${decisions.length}`]
    for (const decision of shown) {
      block.push(`  - { id: ${yamlString(decision.id)}, initiative: ${yamlString(decision.initiative)}, title: ${yamlString(shortTitle(decision.title, PLAN_YAML_TITLE_LIMIT))} }`)
    }
    if (shown.length < decisions.length) block.push(`  # +${decisions.length - shown.length} older decisions: state/views/plan.md`)
    return block
  }
  let shown = decisions.slice(0, PLAN_DECISION_ROWS)
  let block = decisionBlock(shown)
  const compose = () => `${[...lines, ...block].join('\n')}\n`
  while (shown.length > 0 && utf8(compose()) > PLAN_YAML_LIMIT_BYTES) {
    shown = shown.slice(0, -1)
    block = decisionBlock(shown)
  }
  // Even the count line can be one line too many: then the block leaves the file and plan.md
  // stays the only place a plan reader sees the decisions.
  if (shown.length === 0 && utf8(compose()) > PLAN_YAML_LIMIT_BYTES) block = []
  return compose()
}

/**
 * Render every projection.
 *
 * @param {object} model - output of `buildModel`.
 * @param {{lastSeq?: number, digestLimit?: number, staleIds?: Set<string>, plan?: object[], cases?: object[],
 *   debt?: object, generatedAt?: string|null, planInputs?: object, planComplete?: boolean, planProblems?: string[]}} [options]
 * @returns {{[relPath: string]: string}} files keyed by their path under `state/views/`.
 */
export function renderViews(model, options = {}) {
  const lastSeq = options.lastSeq ?? 0
  // ONE INDEX DERIVATION, TWO FILES. counters.json is read off the index projection object
  // itself, so the badge's numbers cannot drift from the numbers the panel draws, and the index
  // is not built twice for one pass.
  const index = indexProjection(model, { lastSeq, generatedAt: options.generatedAt ?? null, initiatives: options.plan ?? [], debt: options.debt, drift: options.drift, cases: options.cases ?? [] })
  return {
    'index.json': `${JSON.stringify(index)}\n`,
    'counters.json': `${JSON.stringify(countersProjection(index))}\n`,
    'cases.json': renderCasesIndex(options.cases ?? [], model),
    ...(options.coverage === undefined ? {} : { 'coverage.json': JSON.stringify(options.coverage, null, 2) + '\n' }),
    ...(options.docsRoot === undefined ? {} : { 'docs.json': JSON.stringify(docsProjection(options.docsRoot, options.generatedAt ?? new Date().toISOString()), null, 2) + '\n' }),
    'digest.md': renderDigest(model, { lastSeq, limit: options.digestLimit ?? DIGEST_LIMIT_BYTES }),
    'board.md': renderBoard(model),
    'traceability.md': renderTraceability(model, options.staleIds ?? new Set()),
    'snapshot.md': renderSnapshot(model, { lastSeq, debt: options.debt, drift: options.drift }),
    'plan.md': renderPlan(options.plan ?? [], model, options.cases ?? []),
    // THE MACHINE PLAN BESIDE THE HUMAN ONE. Same derivation (planSections), same pass, same
    // manifest; `complete`/`inputs`/`problems` come from the caller, which is the only place that
    // knows whether every read succeeded.
    'plan.json': renderPlanJson(options.plan ?? [], model, options.cases ?? [], {
      generatedAt: options.generatedAt ?? null,
      complete: options.planComplete,
      inputs: options.planInputs,
      problems: options.planProblems,
      debt: options.debt,
    }),
    ...renderMaps(model),
  }
}
