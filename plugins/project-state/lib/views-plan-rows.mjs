import { PLAN_JSON_SCHEMA_VERSION, byId, cell, debtProjection, planItemRows } from './views-data.mjs'
import { planAnchorOf, planDecisions, planItemGroupsOf, planStatusCounts } from './views-plan-groups.mjs'
import { coveredIdsOf, criteriaOfRaw } from './coverage.mjs'
export const CONFIRMED_REQUIREMENT_STATUSES = new Set(['done', 'accepted', 'completed', 'implemented', 'verified', 'met', 'proven'])
/**
 * A case in one of these statuses no longer stands as proof. The requirement it names returns to
 * work as a DERIVED state: the plan stops counting it as confirmed and the initiative comes back
 * to the work list; no requirement row and no analysis record is created or edited.
 */
export const FAILED_PROOF_CASE_STATUSES = new Set(['stale', 'failing', 'flaky', 'superseded'])
/** Cases grouped by the requirement their record names (the state REQ id, `reqId`). */
export function casesByRequirement(cases) {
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
export function acceptedRunIdOf(entry) {
  const last = entry?.lastVerified
  if (last === null || typeof last !== 'object') return ''
  if (typeof last.runId !== 'string' || last.runId === '') return ''
  return last.exitCode === 0 ? last.runId : ''
}

/** When a case last changed: its record's `updatedAt`, else the clock of its last recorded run. */
export function caseWhen(entry) {
  if (typeof entry.updatedAt === 'string' && entry.updatedAt !== '') return entry.updatedAt
  const runs = Array.isArray(entry.runs) ? entry.runs.filter((run) => run !== null && typeof run === 'object') : []
  const last = runs.length > 0 ? runs[runs.length - 1] : null
  return last !== null && typeof last.at === 'string' ? last.at : null
}
/** TASK statuses that are finished: everything else is open work. */
export const CLOSED_TASK_STATUSES = new Set(['done', 'cancelled', 'dropped', 'deprecated', 'superseded'])

/** Stage order for the plan: work in flight first, the archive last. */
export const PLAN_STAGE_ORDER = ['active', 'in_progress', 'ready', 'draft', 'completed', 'done', 'dropped']
export const planStageRank = (status) => {
  const index = PLAN_STAGE_ORDER.indexOf(String(status))
  return index < 0 ? PLAN_STAGE_ORDER.length : index
}
/** A row stays one readable line: a long initiative title is cut, never wrapped. */
export const PLAN_TITLE_LIMIT = 90
/** Rows the compact `plan.yaml` carries; the rest of the plan stays in `plan.md`. */
export const PLAN_INITIATIVE_ROWS = 10
export const PLAN_TASK_ROWS = 6
/** DECISION rows the compact `plan.yaml` carries; the rest stays in `plan.md`. */
export const PLAN_DECISION_ROWS = 4
/** Hard cap of `state/plan.yaml`: it travels inside L1, so it must stay a few kilobytes. */
export const PLAN_YAML_LIMIT_BYTES = 4096
/** A title in `plan.yaml` is cut shorter than in `plan.md`: this file travels inside L1. */
export const PLAN_YAML_TITLE_LIMIT = 60
export const shortTitle = (value, limit = PLAN_TITLE_LIMIT) => {
  const text = cell(value)
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`
}
/** At most four ids in a table cell; the rest of the work is listed under "Что осталось". */
export const idCell = (ids) => (ids.length === 0 ? '—' : ids.length <= 4 ? ids.join(', ') : `${ids.slice(0, 4).join(', ')} +${ids.length - 4}`)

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
export function planSections(initiatives, model = { tasks: [] }, cases = []) {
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
export const CLOSED_REQUIREMENT_STATUSES = new Set(['withdrawn', 'superseded', 'rejected'])

/** The status the record stores for a requirement, with the legacy `planned` read as `unverified`. */
export const requirementStatusOf = (requirement) => {
  const status = String(requirement?.status ?? 'unverified')
  return status === 'planned' ? 'unverified' : status
}

/** The weight of a requirement: an empty tier is the normal one, never "unknown". */
export const requirementTierOf = (requirement) => {
  const tier = String(requirement?.tier ?? '')
  return tier === '' ? 'normal' : tier
}

/** A plan row's one-line title: the requirement's first sentence, cut once. */
export const REQUIREMENT_TITLE_LIMIT = 120
export const requirementTitleOf = (requirement) => {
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
export const PLAN_OTHER_GROUP = Object.freeze({ id: 'other', label: 'Неизвестный статус' })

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
export function planCounts(requirements, confirmed, debtKnown) {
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
export function planRequirementRow(row, requirement, { bridged, openById, debt }) {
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
  // THE ITEM JOIN, AND ITS FALLBACK. Ledger entities approved or proposed are the items; when the
  // ledger has none, each initiative stands in for one and says so in `source`.
  const hasPlans = (Array.isArray(model.plans) ? model.plans : []).some((plan) => plan !== null && typeof plan === 'object' && typeof plan.id === 'string')
  const planItems = planItemRows(model.plans ?? [], model, cases, initiatives)
  const items = hasPlans ? planItems : joins.map(({ row, liveRows }, order) => ({
    id: String(row.record.id), title: String(row.record.title ?? ''), order, status: String(row.record.status ?? 'unknown'),
    source: 'initiative', planned: false, batchId: '', verification: '', completionCondition: '', stopReasons: [], createdAt: null,
    updatedAt: null, counts: planCounts(liveRows, row.confirmed.length, debtView !== undefined), requirements: liveRows, cases: [], tasks: [],
  }))
  const groups = hasPlans ? planItemGroupsOf(planItems) : []
  const anchor = hasPlans ? planAnchorOf(planItems) : null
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
      ...planStatusCounts(model.plans ?? []),
      nearestDeferral: deferrals[0] ?? null,
    },
    initiatives: initiativesOut,
    items,
    groups,
    anchor,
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
