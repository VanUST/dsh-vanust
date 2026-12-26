import { isProven } from './store/selection.mjs'
import { PlanOverview } from './plan-overview.mjs'
import { Decisions, PlanItem } from './intake.mjs'
/* Plan screen: the machine plan, the item detail, the drift line and the evidence/links blocks. */
import { PLAN_MD_PATH, PLAN_PATH, h, useRef, useState } from './core.mjs'
import { dateLabel, loadEntity } from './store/requirement-rows.mjs'
import { createPlanItem, editStateEntity, rejectPlanItem } from './store/commands.mjs'
import { errorText, readText } from './store/projection.mjs'
import { Empty, RequirementNotice, Status } from './components.mjs'
import { PlanChronology, PlanGraph } from './plan-graph.mjs'
import { selectRows, LIST_DIRECTIONS } from './list-rule.mjs'
/* ---------- plan: the machine plan the core emits, drawn and never rebuilt ---------- */

/** One plan line: the projection row plus its graph key and proof word; nothing is re-derived. */
export function planRequirementRow(initiative, requirement) {
  const status = String(requirement?.status ?? '')
  return {
    ...requirement,
    key: String(initiative?.id ?? '') + '#' + String(requirement?.id ?? ''),
    initiative: String(initiative?.id ?? ''),
    // A deferred, withdrawn or superseded line keeps the word the status owns.
    proofLabel: status === 'deferred' || status === 'withdrawn' || status === 'superseded' ? undefined : planProofLabel(requirement),
  }
}

/** The proof word of a projection line: the file's own evidence state, never an invented run. */
export function planProofLabel(requirement) {
  const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
  const state = String(evidence?.state ?? 'none')
  const failed = Array.isArray(evidence?.failed) ? evidence.failed.map((entry) => String(entry?.id ?? entry)) : []
  const verified = Array.isArray(evidence?.verified) ? evidence.verified.map(String) : []
  if (state === 'standing') return 'Evidence valid · cases: ' + verified.length
  if (state === 'failed') return 'Evidence invalid: ' + (failed.length === 0 ? 'case not named' : failed.slice(0, 3).join(', ') + (failed.length > 3 ? ' +' + (failed.length - 3) : ''))
  return 'No evidence'
}

/** The human plan reference: a fold reading state/views/plan.md when opened. */
export function PlanMdLink({ remote, sessionId }) {
  const [read, setRead] = useState({ phase: 'idle' })
  const open = () => {
    if (read.phase !== 'idle') return
    setRead({ phase: 'loading' })
    readText(remote, sessionId, PLAN_MD_PATH).then(
      (result) => setRead(result.ok === true
        ? { phase: 'ready', text: result.text }
        : { phase: 'unavailable', message: String(result.message ?? result.code ?? 'plan.md was not read') }),
      (error) => setRead({ phase: 'unavailable', message: errorText(error) }),
    )
  }
  return h('details', { className: 'ps-fold ps-planmd', onToggle: (event) => { if (event?.currentTarget?.open === true) open() } },
    h('summary', null, PLAN_MD_PATH),
    read.phase === 'loading' ? h('p', { className: 'ps-empty' }, 'Reading ' + PLAN_MD_PATH + '…') : null,
    read.phase === 'unavailable' ? h('p', { className: 'ps-empty' }, String(read.message)) : null,
    read.phase === 'ready' ? h('pre', { className: 'ps-pre', tabIndex: 0 }, String(read.text)) : null,
  )
}

/** One criterion's answer in words from the projection's covered/case/run; nothing re-derived. */
export function criterionCoverageWord(criterion) {
  const covered = criterion?.covered === true
  const caseId = String(criterion?.case ?? '')
  const run = String(criterion?.run ?? '')
  if (caseId === '') return covered ? 'covered; the projection names no case' : 'no case covers this criterion'
  if (!covered) return 'case ' + caseId + ' does not cover it'
  if (run === '') return 'covered by case ' + caseId + '; no accepted run recorded'
  return 'covered by case ' + caseId + '; run ' + run + ' accepted'
}

/** One item row from the projection: criteria, tasks, and the owner's draft confirmation. */
export function PlanRequirementDetail({ initiative, requirement, busy, onConfirmDraft }) {
  const [confirming, setConfirming] = useState(false)
  const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
  const criteria = Array.isArray(evidence?.criteria) ? evidence.criteria : []
  const tasks = Array.isArray(requirement?.tasks) ? requirement.tasks : []
  const draft = requirement?.draft === true
  const confirm = async () => {
    if (confirming || busy === true || typeof onConfirmDraft !== 'function') return
    setConfirming(true)
    await onConfirmDraft({ initiative: String(initiative?.id ?? ''), id: String(requirement?.id ?? ''), reqId: requirement?.reqId ?? null })
    setConfirming(false)
  }
  return h('div', null,
    h('h5', null, 'Criteria (' + criteria.length + ')'),
    criteria.length === 0
      ? h('p', { className: 'ps-empty' }, 'The projection names no criterion for this requirement: its coverage is not measured.')
      : h('ul', { className: 'ps-criteria' }, criteria.map((criterion, index) => h('li', { key: String(criterion?.id ?? index) },
          h('strong', null, String(criterion?.text ?? '') === '' ? String(criterion?.id ?? '') : String(criterion.text)),
          h('span', { className: 'ps-meta' }, ' · ' + String(criterion?.id ?? '') + ' · ' + criterionCoverageWord(criterion)),
        ))),
    h('h5', null, 'Tasks (' + tasks.length + ')'),
    tasks.length === 0
      ? h('p', { className: 'ps-empty' }, 'No task is traced to this requirement.')
      : h('ul', { className: 'ps-planlist' }, tasks.map((task, index) => h('li', { key: String(task?.id ?? index) },
          h('code', null, String(task?.id ?? '')), ' ', h('span', null, String(task?.title ?? '')), ' ', h(Status, { status: String(task?.status ?? 'unknown') })))),
    draft
      ? h('p', { className: 'ps-meta' }, 'Draft: the owner has not confirmed this requirement; it stays out of the work plan until then.')
      : null,
    draft && typeof onConfirmDraft === 'function'
      ? h('button', { type: 'button', className: 'ps-btn small', disabled: confirming || busy === true, onClick: confirm }, confirming ? 'Confirming…' : 'Confirm the draft')
      : null,
  )
}

/* The plan is state/views/plan.json: the core owns the derivation, this screen the view. */
export const PLAN_GROUP_WORD = {
  decision: 'Needs decision',
  deferred: 'Deferred',
  proven: 'Proven',
  closed: 'Retired or superseded',
  backlog: 'Later',
  remaining: 'Remaining',
}

export function planGroupWord(group) {
  const id = String(group?.id ?? '')
  return PLAN_GROUP_WORD[id] ?? String(group?.label ?? id)
}

/** Actual events recorded on the plan items, separate from the plan's own order. */
export function planActualEvents(value) {
  const items = Array.isArray(value?.items) ? value.items : []
  return items
    .map((item) => ({ id: String(item?.id ?? ''), title: String(item?.title ?? ''), status: String(item?.status ?? ''), at: String(item?.updatedAt ?? item?.createdAt ?? '') }))
    .filter((event) => event.id !== '' && event.at !== '')
    .sort((left, right) => right.at.localeCompare(left.at))
}

export function PlanMode({ plan, rows, data, selection, onReload, remote, sessionId, busy, notice, expandedKey, onToggle, onConfirmDraft, ...actions }) {
  const [openInitiative, setOpenInitiative] = useState(null)
  const [sort, setSort] = useState('stage')
  const [eventDirection, setEventDirection] = useState(actions.listState?.direction ?? 'new')
  const [eventStatus, setEventStatus] = useState(actions.listState?.status ?? 'all')
  const [eventQuery, setEventQuery] = useState(actions.listState?.query ?? '')
  const rememberList = (patch) => { if (typeof actions.onListState === 'function') actions.onListState(patch) }
  if (plan.phase === 'idle' || plan.phase === 'loading') {
    return h('div', { className: 'ps-plan' },
      h('p', { className: 'ps-kicker' }, 'Plan'),
      h('p', { className: 'ps-loading' }, 'Reading ' + PLAN_PATH + '…'))
  }
  // Not measured is its own state: name the reason, never draw an empty plan.
  if (plan.phase !== 'ready' && plan.phase !== 'refreshing') {
    return h('div', { className: 'ps-plan' },
      h('p', { className: 'ps-kicker' }, 'Plan'),
      h('h2', { className: 'ps-planh' }, 'Plan unavailable'),
      h('p', { className: 'ps-empty' }, 'Reason: ' + String(plan.message ?? plan.code ?? PLAN_PATH + ' was not read') + '.'),
      typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload }, 'Refresh') : null,
      // The human plan beside the reason, as its own block.
      h('p', { className: 'muted' }, 'Human plan:'),
      h(PlanMdLink, { remote, sessionId }),
      h('p', { className: 'muted' }, 'The panel does not build its own plan: the core computes the groups and the counters.'))
  }
  const value = plan.value
  if (Number(value.schemaVersion) === 2) {
    const events = selectRows(planActualEvents(value), { direction: eventDirection, status: eventStatus, query: eventQuery }, { timeOf: (event) => event.at, statusOf: (event) => event.status, keyOf: (event) => event.id })
    return h('div', { className: 'ps-plan' },
      h('p', { className: 'ps-kicker' }, 'Plan order'),
      h('p', { className: 'ps-meta' }, 'Order and dependencies from the plan. What actually happened is listed separately below.'),
      h(PlanChronology, { value, onOpenRequirement: actions.onOpenRequirement, onOpenMode: actions.onOpenMode, onOpenItem: actions.onOpenPlanItem }),
      h('details', { className: 'ps-fold' },
        h('summary', null, 'Actual events (' + events.length + ')'),
        h('div', { className: 'ps-reqfilter', role: 'search', 'aria-label': 'Filter plan events' },
          h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'), h('input', { type: 'search', value: eventQuery, placeholder: 'id, title, status', onChange: (event) => { setEventQuery(event.target.value); rememberList({ query: event.target.value }) } })),
          h('label', { className: 'ps-field' }, h('span', null, 'Status'),
            h('select', { value: eventStatus, onChange: (event) => { setEventStatus(event.target.value); rememberList({ status: event.target.value }) } },
              h('option', { value: 'all' }, 'All'),
              [...new Set(planActualEvents(value).map((event) => event.status))].filter(Boolean).map((word) => h('option', { key: word, value: word }, word)))),
          h('label', { className: 'ps-field' }, h('span', null, 'Order'),
            h('select', { value: eventDirection, onChange: (event) => { setEventDirection(event.target.value); rememberList({ direction: event.target.value }) } },
              LIST_DIRECTIONS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
        ),
        events.length === 0
          ? h('p', { className: 'ps-empty' }, 'No event is recorded on the plan items.')
          : h('ol', { className: 'ps-planlist' }, events.map((event, index) => h('li', { key: event.id + '-' + index },
              h('span', { className: 'ps-meta' }, event.at.slice(0, 10)), ' ', h('code', null, event.id), ' ', event.title, ' ', h('span', { className: 'ps-meta' }, '· ' + event.status)))),
      ),
      h('details', { className: 'ps-fold' },
        h('summary', null, 'Manage plan items'),
        h(PlanItemCrud, { value, remote, sessionId, busy, onReload })))
  }
  const initiatives = [...(value.initiatives ?? [])]
  for (const row of rows ?? []) {
    if (!initiatives.some(entry => entry.id === row.initiative)) initiatives.push({ id: row.initiative, groups: [] })
  }
  const counts = value.counts !== null && typeof value.counts === 'object' ? value.counts : {}
  const decisions = Array.isArray(value.decisions) ? value.decisions : []
  const drafts = selection?.counts ? selection.drafts : value.drafts ?? []
  const archived = Array.isArray(value.archived) ? value.archived : []
  const liveByKey = new Map((Array.isArray(rows) ? rows : []).map((row) => [String(row.key), row]))
  const selectionIssue = selection !== null && selection !== undefined && (selection.phase === 'unavailable' || selection.phase === 'diverged') ? String(selection.reason ?? 'the source is incomplete') : null
  // Each plan item includes drafts and the tasks and evidence linked by the trace.
  const items = Array.isArray(value.items) ? value.items : []
  const itemOf = (initiative) => (initiative === null ? null : items.find((item) => String(item?.id ?? '') === String(initiative.id)) ?? null)
  const numberWord = (number) => (typeof number === 'number' && Number.isFinite(number) ? String(number) : 'unknown')
  const requirementCount = (initiative) => (Array.isArray(initiative?.groups) ? initiative.groups : []).reduce((sum, group) => sum + (Array.isArray(group?.requirements) ? group.requirements.length : 0), 0)
  const provenCount = (initiative) => (initiative.groups ?? []).flatMap(group => group.requirements ?? []).filter(row => !row.draft && isProven({ ...row, ...liveByKey.get(initiative.id + '#' + row.id), planEvidence: row.evidence })).length
  const progressOf = (initiative) => (requirementCount(initiative) === 0 ? null : provenCount(initiative) / requirementCount(initiative))
  const worstOf = (initiative) => {
    const own = initiative?.counts ?? {}
    if (Number(own.violated) > 0) return 0
    if (Number(own.unverified) > 0) return 1
    if (Number(own.deferred) > 0) return 2
    return 3
  }
  const ordered = [...initiatives].sort((left, right) => {
    if (sort === 'progress') return (progressOf(left) ?? 0) - (progressOf(right) ?? 0) || String(left.title).localeCompare(String(right.title))
    if (sort === 'title') return String(left.title).localeCompare(String(right.title))
    return worstOf(left) - worstOf(right) || (progressOf(left) ?? 0) - (progressOf(right) ?? 0) || String(left.title).localeCompare(String(right.title))
  })
  const selected = ordered.find((initiative) => String(initiative.id) === openInitiative) ?? ordered[0] ?? null
  const record = data?.analysis?.find(entry => entry.id === selected?.id)
  // Group counts total the rows the file lists; no regrouping here.
  const groupTotals = []
  for (const initiative of initiatives) {
    for (const group of Array.isArray(initiative?.groups) ? initiative.groups : []) {
      const id = String(group?.id ?? '')
      let entry = groupTotals.find((candidate) => candidate.id === id)
      if (entry === undefined) {
        entry = { id, label: planGroupWord(group), count: 0 }
        groupTotals.push(entry)
      }
      entry.count += Array.isArray(group?.requirements) ? group.requirements.length : 0
    }
  }
  const rowsIn = (group) => (Array.isArray(group?.requirements) ? group.requirements : [])
  const groups = [...(selected?.groups ?? [])]
  const missing = selection?.active?.filter(row => row.initiative === selected?.id && !groups.some(group => rowsIn(group).some(entry => entry.id === row.id)))
  if (missing?.length) groups.push({ id: 'remaining', requirements: missing })
  const decisionsOf = (initiative) => decisions.filter((decision) => String(decision?.initiative ?? '') === String(initiative.id))
  const nearest = counts.nearestDeferral !== null && typeof counts.nearestDeferral === 'object' ? counts.nearestDeferral : null
  const sortModes = [['stage', 'Status'], ['progress', 'Progress'], ['title', 'Title']]
  const item = itemOf(selected)
  // The graph is the requirement view; narrow screens get the same order as a list.
  const graphRows = []
  const seenKeys = new Set()
  for (const initiative of initiatives) {
    for (const group of Array.isArray(initiative?.groups) ? initiative.groups : []) {
      for (const requirement of rowsIn(group)) {
        const key = String(initiative.id) + '#' + String(requirement?.id ?? '')
        if (seenKeys.has(key)) continue
        seenKeys.add(key)
        const line = planRequirementRow(initiative, requirement)
        const live = liveByKey.get(key)
        graphRows.push({ ...line, ...live, draft: requirement.draft === true || live?.draft === true,
          capability: live?.capability ?? requirement.capability, planEvidence: requirement.evidence ?? live?.planEvidence })
      }
    }
  }
  for (const draft of drafts) {
    const key = String(draft.initiative) + '#' + String(draft.id)
    if (seenKeys.has(key)) continue
    seenKeys.add(key)
    graphRows.push({ key, id: String(draft.id), initiative: String(draft.initiative), title: String(draft.title ?? draft.text ?? draft.id),
      status: 'unverified', tier: 'normal', draft: true, proofLabel: '' })
  }
  const graphTasks = [
    ...(Array.isArray(data?.index?.tasks) ? data.index.tasks : []),
    ...initiatives.flatMap((initiative) => (Array.isArray(initiative?.openTasks) ? initiative.openTasks : [])),
  ]
  const graphCases = Array.isArray(actions.cases?.active) ? actions.cases.active : []
  const groupHeadings = groups.map((group) => ({ id: String(group?.id ?? ''), label: planGroupWord(group), count: rowsIn(group).length })).filter((group) => group.count > 0)
  const requirementsTotal = groupTotals.reduce((sum, group) => sum + group.count, 0)
  const requirementsLine = requirementsTotal === 0
    ? null
    : 'Requirements: ' + numberWord(requirementsTotal) + groupTotals.map((group) => ' · ' + String(group.count) + ' ' + planGroupWord(group)).join('')
  const review = () => {
    setOpenInitiative(selection.drafts[0].initiative)
    requestAnimationFrame(() => document.querySelector('.ps-plan .ps-graph')?.focus())
  }
  return h('div', { className: 'ps-plan' },
    h(PlanOverview, { tasks: data?.index?.tasks, selection, cases: actions.cases, onOpenMode: actions.onOpenMode, onReview: review }),
    items.filter(item => item.source === 'plan').map(item => h(PlanItem, { key: item.id, item, remote, sessionId })),
    h('div', { className: 'ps-topline' },
      requirementsLine === null ? null : h('p', { className: 'ps-plancounts' }, requirementsLine),
    ),
    selectionIssue === null ? null : h('div', { className: 'ps-callout warn', role: 'alert' }, h('p', null, 'Some plan details are out of date. Refresh to read the latest saved changes. ' + selectionIssue), typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload }, 'Refresh') : null),
    h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
    selection?.counts || item !== null || drafts.length === 0 ? null : h('details', null, h('summary', null, 'Drafts'), 'Drafts: ' + drafts.map((draft) => String(draft.id) + ' — ' + String(draft.text ?? '')).join('; ')),
    archived.length === 0 ? null : h('details', null, h('summary', null, 'Archive'), 'Archive: ' + archived.map((entry) => String(entry.id) + ' — ' + (String(entry.reason ?? '') || String(entry.archivedAt ?? ''))).join('; ')),
    h('p', { className: 'muted', hidden: nearest === null }, nearest === null
      ? 'Next deferral: none'
      : 'Next deferral: ' + dateLabel(nearest.expiresAt) + ' · ' + String(nearest.requirementId)),
    groupHeadings.length === 0 ? null : h('div', { className: 'ps-stages' },
      groupHeadings.map((group) => h('p', {
        key: group.id,
        className: 'ps-graphgroup ps-tone-' + (group.id === 'proven' ? 'ok' : group.id === 'decision' ? 'warn' : group.id === 'closed' ? 'muted' : 'info'),
      }, group.label + ' · ' + group.count)),
    ),
    h('div', { className: 'ps-crumbs', hidden: initiatives.length <= 1 },
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setOpenInitiative(null), disabled: selected === null }, 'Plan items (' + initiatives.length + ')'),
      selected === null ? null : h('span', { 'aria-hidden': 'true' }, '›'),
      selected === null ? null : h('span', { className: 'ps-crumb-current' }, String(selected.title || 'Plan')),
    ),
    h('div', { className: 'ps-sortbar', role: 'group', 'aria-label': 'Sort plan items' },
      initiatives.length <= 1 ? null : sortModes.map(([id, label]) => h('button', {
        key: id,
        type: 'button',
        className: 'ps-sortbtn' + (sort === id ? ' on' : ''),
        'aria-pressed': sort === id,
        onClick: () => setSort(id),
      }, label)),
    ),
    initiatives.length === 0
      ? h(Empty, { title: 'No plan items' }, h('p', null, 'Add a requirement to get started.'))
      : h('div', { className: 'ps-navframe' + (initiatives.length <= 1 ? ' single' : '') },
          initiatives.length <= 1 ? null : h('div', { className: 'ps-navpane' },
            h('div', { className: 'ps-navlist' }, ordered.map((initiative) => h('button', {
              key: String(initiative.id),
              type: 'button',
              className: 'ps-navitem' + (selected !== null && String(selected.id) === String(initiative.id) ? ' sel' : ''),
              'aria-pressed': selected !== null && String(selected.id) === String(initiative.id),
              onClick: () => { setOpenInitiative(String(initiative.id)) },
            },
            h('span', { className: 'ps-navtitle' }, String(initiative.title || 'Plan item')),
            h('span', { className: 'ps-navmeta' },
              h('span', { className: 'ps-navbar' }, progressOf(initiative) === null ? null : h('i', { style: { width: Math.round(progressOf(initiative) * 100) + '%' } })),
              h('span', { className: 'ps-navcount' }, progressOf(initiative) === null ? 'No accepted requirements' : 'Proven ' + provenCount(initiative) + ' of ' + requirementCount(initiative)),
            )))),
          ),
          h('div', { className: 'ps-planbody' },
            selected === null
              ? h('p', { className: 'ps-empty' }, 'No plan items.')
              : h('div', null,
                  h('h2', { className: 'ps-planbody-h' }, initiatives.length > 1 && item ? item.title : 'Plan graph'),
                  record ? h(Decisions, { key: record.id, record, rows, remote, sessionId, onReload }) : null,
                  h(PlanGraph, {
                    initiatives,
                    rows: graphRows,
                    tasks: graphTasks,
                    cases: graphCases,
                    onOpenRequirement: actions.onOpenRequirement,
                    onOpenMode: actions.onOpenMode,
                  }),
                  h('details', { className: 'ps-fold' },
                    h('summary', null, 'Open tasks (' + (Array.isArray(selected.openTasks) ? selected.openTasks.length : 0) + ')'),
                    Array.isArray(selected.openTasks) && selected.openTasks.length > 0
                      ? h('ul', { className: 'ps-planlist' }, selected.openTasks.map((task) => h('li', { key: String(task.id) },
                          h('code', null, String(task.id)), ' ', h('span', null, String(task.title ?? '')), ' ', h(Status, { status: task.status }))))
                      : h('p', { className: 'ps-empty' }, 'No open tasks.'),
                  ),
                  h('details', { className: 'ps-fold' },
                    h('summary', null, 'Requirement decisions (' + decisionsOf(selected).length + ')'),
                    decisionsOf(selected).length === 0
                      ? h('p', { className: 'ps-empty' }, 'No requirement decisions.')
                      : h('ul', { className: 'ps-planlist' }, decisionsOf(selected).map((decision, index) => h('li', { key: String(decision?.id ?? index) },
                          h('code', null, String(decision?.id ?? '')), ' ', h('span', null, String(decision?.title ?? '')), h('span', { className: 'ps-meta' }, ' · ' + String(decision?.status ?? ''))))),
                  ),
                ),
          ),
        ),
  )
}
export const DRIFT_WORD = { 'in-sync': 'In sync', behind: 'Behind', unknown: 'Not measured' }
export function driftWordOf(drift) {
  const status = drift !== null && typeof drift === 'object' ? String(drift.status ?? 'unknown') : 'unknown'
  return DRIFT_WORD[status] ?? 'Not measured'
}
/** The drift count as a number, or null when the comparison was never measured (never 0). */
export function driftCountOf(drift) {
  if (drift === null || typeof drift !== 'object') return null
  if (drift.status !== 'in-sync' && drift.status !== 'behind') return null
  return Number.isInteger(drift.count) ? drift.count : null
}
/** The build-drift section from index.drift; missing data is "not measured", never zero. */
/** Byte size of the text the workspace read returned; not a filesystem stat, so say so. */
export function buildLineOf(drift) {
  const status = String(drift?.status ?? 'unknown')
  if (status === 'in-sync') return 'Build: in sync'
  if (status === 'behind') {
    const count = driftCountOf(drift)
    return 'Build: behind' + (count === null ? '' : ' (' + count + ')')
  }
  return 'Build: not measured'
}
const PLAN_EMPTY = { title: '', body: '', order: '0', batchId: '', verification: '', completionCondition: '', stopReasons: '' }
/** Plan item CRUD: owner create form, edit with the entity revision, reject with a reason. */
export function PlanItemCrud({ value, remote, sessionId, busy, onReload }) {
  const items = (Array.isArray(value?.items) ? value.items : []).filter((item) => item?.source !== 'initiative')
  const [create, setCreate] = useState(PLAN_EMPTY)
  const [editId, setEditId] = useState('')
  const [loadedId, setLoadedId] = useState('')
  const [draft, setDraft] = useState({ ...PLAN_EMPTY, revision: null })
  const loadSeq = useRef(0)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState(null)
  const canWrite = typeof remote?.commands?.execute === 'function' && typeof sessionId === 'string' && busy !== true
  const setField = (setter, key) => (event) => setter((prev) => ({ ...prev, [key]: event.target.value }))
  const list = (text) => String(text ?? '').split(/[,\n]/).map((entry) => entry.trim()).filter((entry) => entry !== '')
  const done = (reply, text) => { if (!reply.ok) { setNotice({ tone: 'bad', text: reply.message + ' (' + reply.code + ')' }); return false } setNotice({ tone: 'ok', text }); if (typeof onReload === 'function') onReload(); return true }
  const pick = async (event) => {
    const id = event.target.value
    const seq = ++loadSeq.current
    setEditId(id)
    setLoadedId('')
    setDraft({ ...PLAN_EMPTY, revision: null })
    setReason('')
    if (id === '') return
    const entity = await loadEntity(remote, sessionId, id, 'plan')
    if (seq !== loadSeq.current) return
    if (entity.error) { setNotice({ tone: 'bad', text: entity.error }); return }
    const fm = entity.frontmatter ?? {}
    setDraft({ title: String(fm.title ?? ''), body: String(entity.body ?? ''), order: String(fm.order ?? 0), batchId: String(fm.batchId ?? ''), verification: String(fm.verification ?? ''), completionCondition: String(fm.completionCondition ?? ''), stopReasons: (Array.isArray(fm.stopReasons) ? fm.stopReasons : []).join(', '), revision: Number(fm.revision) })
    setLoadedId(id)
  }
  const loaded = editId !== '' && loadedId === editId && draft.revision !== null && Number.isSafeInteger(draft.revision)
  const createItem = (event) => {
    event.preventDefault()
    if (!canWrite) return
    createPlanItem(remote, sessionId, { title: create.title, body: create.body, order: Number(create.order), batchId: create.batchId, completionCondition: create.completionCondition, stopReasons: list(create.stopReasons), ...(create.verification === '' ? {} : { verification: create.verification }), status: 'approved' }).then((reply) => { if (done(reply, 'Created ' + (reply.payload?.id ?? 'plan item') + '.')) setCreate(PLAN_EMPTY) })
  }
  const saveEdit = (event) => {
    event.preventDefault()
    if (!canWrite) return
    if (!loaded) { setNotice({ tone: 'bad', text: editId !== '' && loadedId !== editId ? 'Wait for the plan item to load.' : 'Choose a plan item first.' }); return }
    const patch = { title: draft.title, body: draft.body, order: Number(draft.order), batchId: draft.batchId, completionCondition: draft.completionCondition, stopReasons: list(draft.stopReasons), ...(draft.verification === '' ? {} : { verification: draft.verification }) }
    editStateEntity(remote, sessionId, { id: editId, kind: 'plan', expectedRevision: draft.revision, patch }).then((reply) => { if (done(reply, 'Saved ' + editId + '.')) setDraft((prev) => ({ ...prev, revision: Number(reply.payload?.revision ?? prev.revision) })) })
  }
  const reject = (event) => {
    event.preventDefault()
    if (!canWrite) return
    if (!loaded) { setNotice({ tone: 'bad', text: editId !== '' && loadedId !== editId ? 'Wait for the plan item to load.' : 'Choose a plan item first.' }); return }
    if (reason.trim() === '') { setNotice({ tone: 'bad', text: 'Choose a plan item and write a reason to reject it.' }); return }
    rejectPlanItem(remote, sessionId, { id: editId, expectedRevision: draft.revision, reason: reason.trim() }).then((reply) => done(reply, 'Rejected ' + editId + '.'))
  }
  const field = (label, value, onChange, props = {}) => h('label', { className: 'ps-field' }, h('span', null, label), h('input', { value, disabled: !canWrite, onChange, ...props }))
  const area = (label, value, onChange) => h('label', { className: 'ps-field' }, h('span', null, label), h('textarea', { rows: 2, value, disabled: !canWrite, onChange }))
  const level = (value, onChange) => h('label', { className: 'ps-field' }, h('span', null, 'Verification'), h('select', { value, disabled: !canWrite, onChange }, h('option', { value: '' }, 'Not set'), ['proof', 'case', 'independent'].map((entry) => h('option', { key: entry, value: entry }, entry))))
  const fields = (source, setter) => [
    field('Title', source.title, setField(setter, 'title'), { required: true }),
    area('Body', source.body, setField(setter, 'body')),
    field('Order', source.order, setField(setter, 'order'), { type: 'number', min: '0' }),
    field('Batch', source.batchId, setField(setter, 'batchId')),
    level(source.verification, setField(setter, 'verification')),
    field('Completion condition', source.completionCondition, setField(setter, 'completionCondition')),
    field('Stop reasons', source.stopReasons, setField(setter, 'stopReasons'), { placeholder: 'One reason, another' }),
  ]
  return h('section', { className: 'ps-plancrud', 'aria-label': 'Plan item actions' },
    h('h3', null, 'Add plan item'),
    h('form', { className: 'ps-docform', 'aria-label': 'Create plan item', onSubmit: createItem },
      fields(create, setCreate),
      h('button', { type: 'submit', className: 'ps-btn primary', disabled: !canWrite }, 'Create plan item')),
    h('h3', null, 'Edit or reject a plan item'),
    items.length === 0
      ? h('p', { className: 'ps-meta' }, 'No plan items yet. Initiatives are shown read-only until a plan item exists.')
      : [
          h('form', { className: 'ps-docform', 'aria-label': 'Edit plan item', onSubmit: saveEdit },
            h('label', { className: 'ps-field' }, h('span', null, 'Plan item'), h('select', { value: editId, disabled: !canWrite, onChange: pick },
              h('option', { value: '' }, 'Choose an item'), items.map((item) => h('option', { key: item.id, value: item.id }, item.id + ' — ' + item.title)))),
            fields(draft, setDraft),
            h('button', { type: 'submit', className: 'ps-btn primary', disabled: !canWrite || !loaded }, 'Save changes')),
          h('form', { className: 'ps-docform', 'aria-label': 'Reject plan item', onSubmit: reject },
            area('Reason', reason, (event) => setReason(event.target.value)),
            h('button', { type: 'submit', className: 'ps-btn', disabled: !canWrite || !loaded }, 'Reject with reason')),
        ],
    notice === null ? null : h('p', { className: 'ps-warnline', role: notice.tone === 'bad' ? 'alert' : 'status' }, notice.text))
}

/** True only when the build line was measured and is not in sync. */
export function driftNeedsAttention(drift) {
  if (drift === null || drift === undefined || typeof drift !== 'object') return false
  const status = String(drift.status ?? '')
  return status !== '' && status !== 'in-sync'
}
