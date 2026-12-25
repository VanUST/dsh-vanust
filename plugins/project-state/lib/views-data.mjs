export const VIEW_DIR = 'views'
export const INDEX_SCHEMA_VERSION = 1
export const PLAN_JSON_SCHEMA_VERSION = 2
/** The badge counters' own version: one small file, a different reader from index.json. */
export const COUNTERS_SCHEMA_VERSION = 1
export const DIGEST_LIMIT_BYTES = 3072

export const utf8 = (text) => Buffer.byteLength(text ?? '', 'utf8')
export const byId = (a, b) => String(a.id).localeCompare(String(b.id))

/** Sort helpers: a fixed status order, then id. */
export const STATUS_ORDER = ['open', 'active', 'review', 'done', 'blocked', 'cancelled', 'unverified', 'verified', 'failing', 'stale', 'proposed', 'accepted', 'superseded', 'dropped', 'deprecated']
export const statusRank = (status) => {
  const index = STATUS_ORDER.indexOf(status)
  return index < 0 ? STATUS_ORDER.length : index
}
export const byStatusThenId = (a, b) => statusRank(a.status) - statusRank(b.status) || String(a.id).localeCompare(String(b.id))

/** One deterministic markdown table row. */
export const cell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')

/** Truncate a text to a byte limit on a line boundary, with a deterministic marker. */
export function truncateBytes(text, limit) {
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

export function buildModel({ reqs = [], tasks = [], tests = [], decisions = [], plans = [] }) {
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
  return { reqs: reqRows.sort(byId), tasks: [...tasks].sort(byId), tests: testRows.sort(byId), decisions: [...decisions].sort(byId), plans: [...plans].sort(byId) }
}

const planScalar = (value) => value === null || ['string', 'number', 'boolean'].includes(typeof value) ? value : undefined
const planObjectOf = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const out = {}
  for (const [key, raw] of Object.entries(value)) {
    const scalar = planScalar(raw)
    if (scalar !== undefined) out[key] = scalar
  }
  return Object.keys(out).length === 0 ? null : out
}
const planHistoryOf = (value) => (Array.isArray(value) ? value : []).map(planObjectOf).filter((entry) => entry !== null)

/**
 * THE FACT OF ONE PLAN ITEM from timestamps already recorded: child sessions and task records,
 * case runs and journal events. The calendar span is the max-minus-min of the observed moments,
 * so parallel work is not summed; timed runs are kept separately. No observation is null, never 0.
 */
export function planFactOf({ tasks = [], cases = [], events = [], taskIds = new Set() } = {}) {
  const stamp = (value) => {
    if (typeof value !== 'string' || value.trim() === '') return null
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? ms : null
  }
  const times = []
  let sessionCount = 0
  let taskCount = 0
  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (task === null || typeof task !== 'object') continue
    for (const session of Array.isArray(task.sessions) ? task.sessions : []) {
      if (session === null || typeof session !== 'object') continue
      const ms = stamp(session.createdAt)
      if (ms !== null) { times.push(ms); sessionCount += 1 }
    }
    let hasTaskTime = false
    for (const key of ['createdAt', 'updatedAt']) {
      const ms = stamp(task[key])
      if (ms !== null) { times.push(ms); hasTaskTime = true }
    }
    if (hasTaskTime) taskCount += 1
  }
  let runCount = 0
  let runTimed = false
  let runMs = 0
  for (const entry of Array.isArray(cases) ? cases : []) {
    if (entry === null || typeof entry !== 'object') continue
    for (const run of Array.isArray(entry.runs) ? entry.runs : []) {
      if (run === null || typeof run !== 'object') continue
      const at = stamp(run.at)
      const duration = Number.isFinite(run.durationMs) && run.durationMs >= 0 ? run.durationMs : null
      if (at === null && duration === null) continue
      runCount += 1
      if (at !== null) times.push(at)
      if (duration !== null) {
        runTimed = true
        runMs += duration
        if (at !== null) times.push(at + duration)
      }
    }
  }
  let eventCount = 0
  for (const event of Array.isArray(events) ? events : []) {
    if (event === null || typeof event !== 'object' || event.kind !== 'task' || !taskIds.has(String(event.id))) continue
    const at = stamp(event.at)
    if (at !== null) { times.push(at); eventCount += 1 }
  }
  times.sort((left, right) => left - right)
  const first = times.length > 0 ? times[0] : null
  const last = times.length > 0 ? times[times.length - 1] : null
  // One observed moment names the time, not a duration: the calendar span is not measured yet.
  const calendarMs = first !== null && last !== null && last > first ? last - first : null
  const runValue = runTimed ? runMs : null
  const value = calendarMs !== null ? calendarMs : runValue
  return {
    measured: value !== null,
    unit: 'ms',
    value,
    calendarMs,
    runMs: runValue,
    firstAt: first === null ? null : new Date(first).toISOString(),
    lastAt: last === null ? null : new Date(last).toISOString(),
    sources: { sessions: sessionCount, tasks: taskCount, runs: runCount, events: eventCount },
  }
}

/** THE PLAN ITEMS joined to what executes them (ARCH-PLANVIEW-1): approved and proposed rows; a
 * req link joins a requirement and the mirror recordId#itemId is a fallback only with no req link. */
export function planItemRows(plans = [], model = {}, cases = [], initiatives = [], options = {}) {
  const reqs = Array.isArray(model.reqs) ? model.reqs : []
  const tasks = Array.isArray(model.tasks) ? model.tasks : []
  const tests = Array.isArray(model.tests) ? model.tests : []
  const targets = new Map([
    ['req', new Set(reqs.map((entry) => String(entry.id)))],
    ['test', new Set(tests.map((entry) => String(entry.id)))],
    ['task', new Set(tasks.map((entry) => String(entry.id)))],
  ])
  const caseIndex = new Map()
  for (const entry of Array.isArray(cases) ? cases : []) {
    if (entry === null || typeof entry !== 'object' || typeof entry.id !== 'string' || typeof entry.reqId !== 'string') continue
    if (!caseIndex.has(entry.reqId)) caseIndex.set(entry.reqId, [])
    caseIndex.get(entry.reqId).push(entry)
  }
  const entries = (Array.isArray(plans) ? plans : [])
    .filter((plan) => plan !== null && typeof plan === 'object' && typeof plan.id === 'string' && (plan.status === 'approved' || plan.status === 'proposed'))
    .sort((left, right) => Number(left.order ?? 0) - Number(right.order ?? 0) || byId(left, right))
  return entries.map((plan, index) => {
    const recordId = String(plan.recordId ?? '')
    const itemId = String(plan.itemId ?? '')
    const linkedReqIds = new Set()
    for (const link of Array.isArray(plan.links) ? plan.links : []) {
      if (link !== null && typeof link === 'object' && link.kind === 'req' && typeof link.id === 'string') linkedReqIds.add(link.id)
    }
    const requirements = []
    // THE MIRROR IS A FALLBACK: only an item with no req link falls back to recordId#itemId.
    if (linkedReqIds.size === 0) {
      const mirrors = reqs
        .filter((req) => req?.analysisRef !== null && typeof req?.analysisRef === 'object'
          && String(req.analysisRef.initiative ?? '') === recordId && String(req.analysisRef.requirementId ?? '') === itemId)
        .map((req) => String(req.id))
      const mirrorId = mirrors[0] ?? null
      for (const id of mirrors) linkedReqIds.add(id)
      for (const record of Array.isArray(initiatives) ? initiatives : []) {
        if (record?.id !== recordId) continue
        const requirement = (Array.isArray(record.requirements) ? record.requirements : [])
          .find((entry) => entry?.id === itemId)
        if (requirement === undefined) continue
        const text = String(requirement.text ?? '').trim()
        requirements.push({
          id: itemId,
          reqId: mirrorId,
          recordId,
          itemId,
          title: text === '' ? itemId : text.split(/(?<=[.!?])\s/)[0].slice(0, 120),
          status: String(requirement.status ?? 'unknown'),
          criteria: Array.isArray(requirement.criteria) ? requirement.criteria.length : 0,
        })
        break
      }
    }
    // EVERY LINKED REQ IS ITS OWN ROW: an item may link several, and several items may link one.
    for (const req of reqs.filter((entry) => linkedReqIds.has(String(entry.id))).sort(byId)) {
      if (requirements.some((row) => row.reqId === String(req.id) || row.id === String(req.id))) continue
      requirements.push({
        id: String(req.id),
        reqId: String(req.id),
        recordId,
        itemId,
        title: String(req.title ?? ''),
        status: String(req.status ?? 'unknown'),
        criteria: Array.isArray(req.criteria) ? req.criteria.length : 0,
      })
    }
    const joinIds = new Set([...linkedReqIds, ...requirements.map((row) => String(row.id)), ...requirements.map((row) => String(row.reqId ?? ''))].filter((id) => id !== ''))
    const caseRows = [...joinIds].sort().flatMap((reqId) => caseIndex.get(reqId) ?? [])
      .filter((entry, position, list) => list.findIndex((other) => other.id === entry.id) === position)
      .sort(byId)
      .map((entry) => ({ id: String(entry.id), reqId: String(entry.reqId), status: String(entry.status ?? 'unknown') }))
    const taskIds = new Set()
    for (const task of tasks) {
      if (taskRequirementIds(task).some((id) => joinIds.has(id))) taskIds.add(String(task.id))
    }
    for (const link of Array.isArray(plan.links) ? plan.links : []) {
      if (link !== null && typeof link === 'object' && link.kind === 'task' && typeof link.id === 'string') taskIds.add(link.id)
    }
    const taskRows = tasks.filter((task) => taskIds.has(String(task.id))).sort(byId).map((task) => ({
      id: String(task.id),
      title: String(task.title ?? ''),
      status: String(task.status ?? 'unknown'),
    }))
    const unresolvedLinks = (Array.isArray(plan.links) ? plan.links : [])
      .filter((link) => link !== null && typeof link === 'object' && typeof link.kind === 'string' && typeof link.id === 'string' && link.id !== '')
      .filter((link) => !(targets.get(link.kind)?.has(link.id) ?? false))
      .map((link) => ({ kind: link.kind, id: link.id }))
    const caseIds = new Set(caseRows.map((entry) => entry.id))
    const linkedCases = (Array.isArray(cases) ? cases : []).filter((entry) => entry !== null && typeof entry === 'object' && caseIds.has(String(entry.id)))
    const linkedTasks = tasks.filter((task) => taskIds.has(String(task.id)))
    const fact = planFactOf({ tasks: linkedTasks, cases: linkedCases, events: options.events, taskIds })
    return {
      id: String(plan.id), title: String(plan.title ?? ''), body: String(plan.body ?? ''), order: Number.isSafeInteger(plan.order) ? plan.order : index,
      status: String(plan.status ?? 'unknown'), source: 'plan', planned: plan.status === 'proposed', batchId: String(plan.batchId ?? ''), unresolvedLinks,
      verification: String(plan.verification ?? ''), completionCondition: String(plan.completionCondition ?? ''),
      stopReasons: (Array.isArray(plan.stopReasons) ? plan.stopReasons : []).map(String),
      createdAt: typeof plan.createdAt === 'string' && plan.createdAt !== '' ? plan.createdAt : null,
      updatedAt: typeof plan.updatedAt === 'string' && plan.updatedAt !== '' ? plan.updatedAt : null,
      recordId, itemId, section: String(plan.section ?? ''), dependsOn: (Array.isArray(plan.dependsOn) ? plan.dependsOn : []).map(String), counts: { requirements: requirements.length, cases: caseRows.length, tasks: taskRows.length },
      estimate: planObjectOf(plan.estimate), estimateHistory: planHistoryOf(plan.estimateHistory),
      timeLimit: planObjectOf(plan.timeLimit), timeLimitHistory: planHistoryOf(plan.timeLimitHistory), fact,
      requirements, cases: caseRows, tasks: taskRows,
    }
  })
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
export function debtProjection(debt) {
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
export function driftProjection(drift) {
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

