/* Plan screen: the machine plan, the item detail, the drift line and the evidence/links blocks. */
import { PLAN_MD_PATH, PLAN_PATH, h, useEffect, useRef, useState } from './core.mjs'
import { dateRu, errorText, readText } from './store.mjs'
import { Empty, RequirementNotice, Status } from './components.mjs'
import { RequirementRow } from './requirements.mjs'

/* ---------- plan: the machine plan the core emits, drawn and never rebuilt ---------- */

/**
 * ONE PLAN LINE FROM THE PROJECTION ALONE: what the row draws when the analysis records are
 * not loaded. Evidence stays null - the projection's evidence names cases, not the last run -
 * and the proof word comes from the projection's own state, so the row never claims a run the
 * file did not measure.
 */
export function planRequirementRow(initiative, requirement) {
  const status = String(requirement?.status ?? 'unverified')
  const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
  return {
    key: String(initiative?.id ?? '') + '#' + String(requirement?.id ?? ''),
    id: String(requirement?.id ?? ''),
    initiative: String(initiative?.id ?? ''),
    title: String(requirement?.title ?? requirement?.id ?? ''),
    status,
    tier: String(requirement?.tier ?? '') === '' ? 'normal' : String(requirement.tier),
    // null IS "THE PLAN DOES NOT KNOW", not "no debt": the file says so itself.
    debt: requirement?.debt === true ? true : requirement?.debt === false ? false : null,
    reqId: typeof requirement?.reqId === 'string' && requirement.reqId !== '' ? requirement.reqId : null,
    criteria: Number.isInteger(requirement?.criteria) ? requirement.criteria : 0,
    covered: Array.isArray(evidence?.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : [],
    evidence: null,
    // THE TASK THE CORE TRACED for this requirement, or null when none is open.
    workingTask: requirement?.workingTask !== null && typeof requirement?.workingTask === 'object' ? requirement.workingTask : null,
    // A deferred, withdrawn or superseded line keeps the word the status owns.
    proofLabel: status === 'deferred' || status === 'withdrawn' || status === 'superseded' ? undefined : planProofLabel(requirement),
    deferral: status === 'deferred' ? { reason: '', expiresAt: typeof requirement?.expiresAt === 'string' ? requirement.expiresAt : '', ownerQuote: '' } : null,
    source: undefined,
  }
}

/** The proof word of a projection line: the file's own evidence state, never an invented run. */
export function planProofLabel(requirement) {
  const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
  const state = String(evidence?.state ?? 'none')
  const failed = Array.isArray(evidence?.failed) ? evidence.failed.map((entry) => String(entry?.id ?? entry)) : []
  const verified = Array.isArray(evidence?.verified) ? evidence.verified.map(String) : []
  if (state === 'standing') return 'Evidence holds · cases: ' + verified.length
  if (state === 'failed') return 'Evidence lost: ' + (failed.length === 0 ? 'case not named' : failed.slice(0, 3).join(', ') + (failed.length > 3 ? ' +' + (failed.length - 3) : ''))
  return 'No evidence'
}

/**
 * The reference to the human plan. The panel has no file viewer of its own, so the link is a
 * fold that reads state/views/plan.md once, when the owner opens it: the screen that says
 * "not measured" must still lead to the plan the core did write.
 */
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

/**
 * THE PROJECTION'S ANSWER FOR ONE CRITERION, in words. state/views/plan.json names, per criterion,
 * the case that covers it and the run that case's record accepted; a criterion no case covers is
 * said in words rather than left as an empty cell. Nothing is derived here: the screen reads
 * `covered`, `case` and `run` as the core wrote them.
 */
export function criterionCoverageWord(criterion) {
  const covered = criterion?.covered === true
  const caseId = String(criterion?.case ?? '')
  const run = String(criterion?.run ?? '')
  if (caseId === '') return covered ? 'covered; the projection names no case' : 'no case covers this criterion'
  if (!covered) return 'case ' + caseId + ' does not cover it'
  if (run === '') return 'covered by case ' + caseId + '; no accepted run recorded'
  return 'covered by case ' + caseId + '; run ' + run + ' accepted'
}

/**
 * THE DETAIL OF ONE ITEM ROW, drawn from the projection alone: every criterion with the case and
 * the run that cover it, every task the trace names, and - for a draft - the owner's confirmation.
 * The analysis record is not read and no coverage is recomputed: this screen shows the answer
 * state/views/plan.json already carries.
 *
 * A DRAFT IS A RECORD FLAG, NOT A STATUS: the row sits outside the work groups until the owner
 * confirms it, and the chip and the button are the only controls here. The confirm is the owner's
 * intake action the panel already offers on the requirement card; the host wires it as
 * `onConfirmDraft`, and a composition without that action draws no control at all.
 */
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

/**
 * THE PLAN SCREEN DRAWS `state/views/plan.json` (ARCH-PANEL-PLAN-1). The core owns the
 * derivation - initiatives in plan.md's order, the owner's groups with their labels, the
 * counters, the nearest deferral, the open tasks, the decisions, the drafts and the archive -
 * and this screen draws it. No group test lives here, so the two cannot disagree about which
 * requirement is a decision and which is left over.
 *
 * WHAT THE SCREEN STILL OWNS: the order of the initiative list, the group filter and the
 * expansion of a row. The expanded row is the PROJECTION'S detail - each criterion with the case
 * and the run that cover it, the tasks the trace names, and the draft's confirmation - so this
 * screen reads no analysis record and recomputes nothing; the record's editor stays on the
 * Requirements screen, where the record is the subject.
 */
/**
 * THE SIX GROUPS THE CORE WRITES HAVE STABLE IDS, so the panel names them in its own
 * language (the owner's rule: the interface is English, the record's text is the record's).
 * Any other group keeps the projection's own label, so a group the core adds still appears
 * under the name it was given instead of vanishing or being re-christened here.
 */
export const PLAN_GROUP_WORD = {
  decision: 'Needs a decision',
  deferred: 'Deferred',
  proven: 'Proven',
  closed: 'Removed or replaced',
  backlog: 'Backlog',
  remaining: 'Remaining',
}

export function planGroupWord(group) {
  const id = String(group?.id ?? '')
  return PLAN_GROUP_WORD[id] ?? String(group?.label ?? id)
}

export function PlanMode({ plan, remote, sessionId, busy, notice, expandedKey, onToggle, onConfirmDraft }) {
  const [openInitiative, setOpenInitiative] = useState(null)
  const [sort, setSort] = useState('stage')
  const [groupFilter, setGroupFilter] = useState(null)
  if (plan.phase === 'idle' || plan.phase === 'loading') {
    return h('div', { className: 'ps-plan' },
      h('p', { className: 'ps-kicker' }, 'Plan'),
      h('p', { className: 'ps-loading' }, 'Reading ' + PLAN_PATH + '…'))
  }
  // NOT MEASURED IS A STATE OF ITS OWN. A missing, incomplete or older-schema plan is never
  // drawn as an empty plan and never rebuilt here: the screen names the reason and points at
  // the human plan the core did write.
  if (plan.phase !== 'ready' && plan.phase !== 'refreshing') {
    return h('div', { className: 'ps-plan' },
      h('p', { className: 'ps-kicker' }, 'Plan'),
      h('h2', { className: 'ps-planh' }, 'Plan not measured'),
      h('p', { className: 'ps-empty' }, 'Reason: ' + String(plan.message ?? plan.code ?? PLAN_PATH + ' was not read') + '.'),
      // THE HUMAN PLAN BESIDE IT: a fold that reads state/views/plan.md when opened. A block
      // element, so it stands on its own line and not inside a paragraph.
      h('p', { className: 'muted' }, 'Human plan:'),
      h(PlanMdLink, { remote, sessionId }),
      h('p', { className: 'muted' }, 'The panel does not build its own plan: the core computes the groups and the counters.'))
  }
  const value = plan.value
  const initiatives = Array.isArray(value.initiatives) ? value.initiatives : []
  const counts = value.counts !== null && typeof value.counts === 'object' ? value.counts : {}
  const decisions = Array.isArray(value.decisions) ? value.decisions : []
  const drafts = Array.isArray(value.drafts) ? value.drafts : []
  const archived = Array.isArray(value.archived) ? value.archived : []
  // THE ITEM JOIN IS THE SCREEN'S SPINE. plan.json names one item per initiative while the ledger
  // has no plan-item entity; the item carries every live requirement - the drafts too - with its
  // criteria, the case and run that cover each one, and the tasks the trace names. The screen
  // draws that and reads nothing else: no coverage is computed here and no record is opened.
  const items = Array.isArray(value.items) ? value.items : []
  const itemOf = (initiative) => (initiative === null ? null : items.find((item) => String(item?.id ?? '') === String(initiative.id)) ?? null)
  // A COUNTER THE FILE LEAVES NULL IS "NOT MEASURED". inDebt is null when the Analysis Record
  // is not mounted; printing 0 there would tell the owner that nothing owes proof.
  const numberWord = (number) => (typeof number === 'number' && Number.isFinite(number) ? String(number) : 'unknown')
  const requirementCount = (initiative) => Number(initiative?.counts?.requirements ?? 0)
  const confirmedCount = (initiative) => Number(initiative?.counts?.confirmed ?? 0)
  const progressOf = (initiative) => (requirementCount(initiative) === 0 ? 0 : confirmedCount(initiative) / requirementCount(initiative))
  const worstOf = (initiative) => {
    const own = initiative?.counts ?? {}
    if (Number(own.violated) > 0) return 0
    if (Number(own.unverified) > 0) return 1
    if (Number(own.deferred) > 0) return 2
    return 3
  }
  const ordered = [...initiatives].sort((left, right) => {
    if (sort === 'progress') return progressOf(left) - progressOf(right) || String(left.title).localeCompare(String(right.title))
    if (sort === 'title') return String(left.title).localeCompare(String(right.title))
    return worstOf(left) - worstOf(right) || progressOf(left) - progressOf(right) || String(left.title).localeCompare(String(right.title))
  })
  const selected = ordered.find((initiative) => String(initiative.id) === openInitiative) ?? ordered[0] ?? null
  // THE PLAN-WIDE GROUP COUNTS ARE TOTALS OF THE ROWS THE FILE LISTS, not a regrouping: the
  // file already put every requirement in exactly one group.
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
  const groups = selected === null ? [] : (Array.isArray(selected.groups) ? selected.groups : [])
  const shownGroups = groupFilter === null ? groups : groups.filter((group) => String(group.id) === groupFilter)
  const visibleRows = shownGroups.reduce((sum, group) => sum + rowsIn(group).length, 0)
  const decisionsOf = (initiative) => decisions.filter((decision) => String(decision?.initiative ?? '') === String(initiative.id))
  const nearest = counts.nearestDeferral !== null && typeof counts.nearestDeferral === 'object' ? counts.nearestDeferral : null
  const sortModes = [['stage', 'by stage'], ['progress', 'by progress'], ['title', 'by title']]
  // THE ITEM'S ROWS: every live requirement the projection joins to the selected initiative. The
  // groups hold the work rows, so a draft is the only row the groups do not name - the two lists
  // never list the same requirement twice.
  const item = itemOf(selected)
  const itemRequirements = item === null ? [] : (Array.isArray(item.requirements) ? item.requirements : [])
  const draftRows = itemRequirements.filter((requirement) => requirement?.draft === true)
  const listedRows = visibleRows + draftRows.length
  // ONE ROW, DRAWN THE SAME WAY IN EVERY SECTION. The shared row owns the toggle, the keyboard path
  // and the focus return; the expanded slot is the projection's own detail, so the screen reads no
  // record and recomputes no coverage.
  const rowOf = (initiative, requirement) => {
    const key = String(initiative.id) + '#' + String(requirement?.id ?? '')
    const line = planRequirementRow(initiative, requirement)
    return h(RequirementRow, {
      key,
      // THE DRAFT MARK SITS ON ITS ROW, not only in the section: the shared row draws its title as
      // a node, so a draft's title carries the chip. Every other field stays the projection's.
      row: requirement?.draft === true
        ? { ...line, title: [String(line.title), ' ', h('span', { key: 'draft', className: 'ps-draftchip' }, 'draft')] }
        : line,
      task: requirement?.workingTask !== null && typeof requirement?.workingTask === 'object' ? requirement.workingTask : undefined,
      selected: expandedKey === key,
      onToggle,
      editor: expandedKey === key ? h(PlanRequirementDetail, { initiative, requirement, busy, onConfirmDraft }) : null,
    })
  }
  // THE HEADCOUNT IS THE RECORD'S: plan.json counts the requirements the record holds, the drafts
  // included, while the tile groups count the work rows. A file without the count falls back to
  // the tiles, so an older projection still prints a number it measured.
  const requirementsTotal = Number.isFinite(counts.requirements) ? counts.requirements : groupTotals.reduce((sum, group) => sum + group.count, 0)
  return h('div', { className: 'ps-plan' },
    // THE SAME TOP LINE AS REQUIREMENTS AND TESTS: the title on the left, what the screen
    // measures on the right, one baseline and one set of paddings.
    h('div', { className: 'ps-topline' },
      h('p', { className: 'ps-kicker' }, 'Plan'),
      h('p', { className: 'ps-plancounts' },
        'Requirements: ' + numberWord(requirementsTotal) +
        groupTotals.map((group) => ' · ' + String(group.count) + ' ' + planGroupWord(group)).join('')),
    ),
    h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
    // THE FLAT LIST IS THE FALLBACK: with an item join the drafts are rows below and carry their
    // own criteria, so the summary paragraph would repeat them.
    item !== null || drafts.length === 0 ? null : h('p', { className: 'muted' }, 'Drafts: ' + drafts.map((draft) => String(draft.id) + ' — ' + String(draft.text ?? '')).join('; ')),
    archived.length === 0 ? null : h('p', { className: 'muted' }, 'Auto-archive: ' + archived.map((entry) => String(entry.id) + ' — ' + (String(entry.reason ?? '') || String(entry.archivedAt ?? ''))).join('; ')),
    h('h2', { className: 'ps-planh' }, 'Work plan'),
    h('p', { className: 'muted' }, nearest === null
      ? 'Next deferral: none'
      : 'Next deferral: ' + dateRu(nearest.expiresAt) + ' · ' + String(nearest.initiative) + '#' + String(nearest.requirementId)),
    h('div', { className: 'ps-stages' },
      groupTotals.map((group) => h('button', {
        type: 'button',
        key: group.id,
        className: 'ps-stagecount' + (groupFilter === group.id ? ' on' : '') + (group.id === 'decision' ? ' ps-stagecount-broken' : ''),
        'aria-pressed': groupFilter === group.id,
        onClick: () => setGroupFilter(groupFilter === group.id ? null : group.id),
      // The label keeps its own case: "2 needs a decision" read as a fragment, not a count.
      }, h('b', null, String(group.count)), ' ' + planGroupWord(group))),
    ),
    h('div', { className: 'ps-crumbs' },
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setOpenInitiative(null), disabled: selected === null }, 'All initiatives (' + initiatives.length + ')'),
      selected === null ? null : h('span', { 'aria-hidden': 'true' }, '›'),
      selected === null ? null : h('span', { className: 'ps-crumb-current' }, String(selected.title ?? selected.id)),
    ),
    h('div', { className: 'ps-sortbar', role: 'group', 'aria-label': 'Initiative order' },
      sortModes.map(([id, label]) => h('button', {
        key: id,
        type: 'button',
        className: 'ps-sortbtn' + (sort === id ? ' on' : ''),
        'aria-pressed': sort === id,
        onClick: () => setSort(id),
      }, label)),
    ),
    initiatives.length === 0
      ? h(Empty, { title: 'The machine plan has no initiative' }, h('p', null, PLAN_PATH + ' names no initiative; the panel adds nothing of its own.'))
      : h('div', { className: 'ps-navframe' },
          h('div', { className: 'ps-navpane' },
            h('div', { className: 'ps-navlist' }, ordered.map((initiative) => h('button', {
              key: String(initiative.id),
              type: 'button',
              className: 'ps-navitem' + (selected !== null && String(selected.id) === String(initiative.id) ? ' sel' : ''),
              'aria-pressed': selected !== null && String(selected.id) === String(initiative.id),
              onClick: () => { setOpenInitiative(String(initiative.id)); setGroupFilter(null) },
            },
            h('span', { className: 'ps-navtitle' }, String(initiative.title ?? initiative.id)),
            h('span', { className: 'ps-navmeta' },
              h('span', { className: 'ps-navstage' }, String(initiative.id)),
              h('span', { className: 'ps-navbar' }, h('i', { style: { width: Math.round(progressOf(initiative) * 100) + '%' } })),
              h('span', { className: 'ps-navcount' }, confirmedCount(initiative) + '/' + requirementCount(initiative)),
            )))),
          ),
          h('div', { className: 'ps-planbody' },
            selected === null
              ? h('p', { className: 'ps-empty' }, 'No initiative to show.')
              : h('div', null,
                  h('h3', { className: 'ps-planbody-h' }, String(selected.title ?? selected.id)),
                  h('div', { className: 'ps-bodyhead' },
                    h('code', { className: 'ps-iid' }, String(selected.id)),
                    h('span', { className: 'ps-count' }, h('b', null, String(Array.isArray(selected.openTasks) ? selected.openTasks.length : 0)), ' open tasks'),
                    h('span', { className: 'ps-count' }, h('b', null, String(decisionsOf(selected).length)), ' decisions'),
                  ),
                  h('h4', null, 'Requirements (' + listedRows + ')'),
                  listedRows === 0
                    ? h('p', { className: 'ps-empty' }, requirementCount(selected) === 0
                      ? 'This initiative has no requirement yet.'
                      : groupFilter !== null
                        ? 'No requirement in this group.'
                        : 'The plan counts ' + requirementCount(selected) + ' requirements here and lists no row for them: coverage is not measured.')
                    : [
                        // THE WORK ROWS, in the owner's groups: the projection placed each one.
                        shownGroups.filter((group) => rowsIn(group).length > 0).map((group) => h('section', { className: 'ps-plansec', key: String(group.id) },
                          h('h3', null, planGroupWord(group) + ' · ' + rowsIn(group).length),
                          h('ul', { className: 'ps-reqlist' }, rowsIn(group).map((requirement) => rowOf(selected, requirement))),
                        )),
                        // THE DRAFTS: the requirements the record holds and the owner has not
                        // confirmed. They sit in no group, so the item is the only list that names
                        // them; each row carries its criteria, its tasks and the owner's confirm.
                        draftRows.length === 0 ? null : h('section', { className: 'ps-plansec', key: 'drafts' },
                          h('h3', null, 'Drafts · ' + draftRows.length),
                          h('p', { className: 'muted' }, 'A draft waits for the owner. It joins the work plan when the owner confirms it.'),
                          h('ul', { className: 'ps-reqlist' }, draftRows.map((requirement) => rowOf(selected, requirement))),
                        ),
                      ],
                  h('details', { className: 'ps-fold' },
                    h('summary', null, 'Open tasks (' + (Array.isArray(selected.openTasks) ? selected.openTasks.length : 0) + ')'),
                    Array.isArray(selected.openTasks) && selected.openTasks.length > 0
                      ? h('ul', { className: 'ps-planlist' }, selected.openTasks.map((task) => h('li', { key: String(task.id) },
                          h('code', null, String(task.id)), ' ', h('span', null, String(task.title ?? '')), ' ', h(Status, { status: task.status }))))
                      : h('p', { className: 'ps-empty' }, 'This initiative has no open task.'),
                  ),
                  h('details', { className: 'ps-fold' },
                    h('summary', null, 'Decisions (' + decisionsOf(selected).length + ')'),
                    decisionsOf(selected).length === 0
                      ? h('p', { className: 'ps-empty' }, 'No decision names this initiative.')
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

/**
 * The build-drift SECTION in the left column: status, count, changes, running and installed,
 * read from index.drift and never recomputed. Missing data is "not measured" with count
 * null, not zero. The header keeps the one-word build state; this section is the detail.
 */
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

/**
 * DOES THE BUILD LINE HAVE NEWS? A projection that measured the running server against what
 * is installed answers behind or in-sync; anything else was not measured. The header shows
 * the line only when it is measured AND not in sync, so a healthy install carries no badge.
 */
export function driftNeedsAttention(drift) {
  if (drift === null || drift === undefined || typeof drift !== 'object') return false
  const status = String(drift.status ?? '')
  return status !== '' && status !== 'in-sync'
}
