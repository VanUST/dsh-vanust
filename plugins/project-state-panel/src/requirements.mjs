/* Requirements screen and its cards, filters and edit/intake controls. */
import { REQUIREMENT_LEGEND, dateTimeLabel, deferralOverdue, requirementStatusLabel, requirementTierLabel } from './store/requirement-rows.mjs'
import { isProven } from './store/selection.mjs'
import { h, useEffect, useRef, useState } from './core.mjs'
import { Alert, Empty, RequirementNotice } from './components.mjs'
import { RequirementCard } from './requirements/card-forms.mjs'


/* ---------- requirements mode ---------- */

/** The tone class of one requirement status; unknown statuses get a neutral chip. */
export function requirementTone(status) {
  const key = String(status ?? '')
  if (key === 'proven') return 'proven'
  if (key === 'violated') return 'violated'
  if (key === 'deferred') return 'deferred'
  if (key === 'withdrawn') return 'withdrawn'
  if (key === 'superseded') return 'superseded'
  if (key === 'unverified') return 'unverified'
  return 'muted'
}

export const REQUIREMENT_SORTS = [
  { id: 'old', label: 'Oldest first' },
  { id: 'must', label: 'Must first' },
  { id: 'status', label: 'Status' },
]
export const REQUIREMENT_STATUS_RANK = { violated: 0, unverified: 1, deferred: 2, proven: 3, withdrawn: 4, superseded: 5 }
export const TIER_RANK = { must: 0, normal: 1, backlog: 2 }

/** Filter and order the analysis rows; a copy, never the input. */
export function filterRequirementRows(rows, filters = {}) {
  const needle = String(filters.q ?? '').trim().toLowerCase()
  const status = String(filters.status ?? 'all')
  const tier = String(filters.tier ?? 'all')
  const debtOnly = filters.debt === true
  const sort = String(filters.sort ?? 'old')
  const out = (Array.isArray(rows) ? rows : []).filter((row) => {
    if (status === 'draft' ? !row.draft : status !== 'all' && row.status !== status) return false
    if (tier !== 'all' && row.tier !== tier) return false
    if (debtOnly && row.debt !== true) return false
    if (needle !== '' && !(row.id + ' ' + row.text + ' ' + row.capability).toLowerCase().includes(needle)) return false
    return true
  })
  out.sort((left, right) => {
    if (sort === 'must') return (TIER_RANK[left.tier] ?? 9) - (TIER_RANK[right.tier] ?? 9) || (REQUIREMENT_STATUS_RANK[left.status] ?? 9) - (REQUIREMENT_STATUS_RANK[right.status] ?? 9) || left.order - right.order
    if (sort === 'status') return (REQUIREMENT_STATUS_RANK[left.status] ?? 9) - (REQUIREMENT_STATUS_RANK[right.status] ?? 9) || left.order - right.order
    return left.order - right.order || String(left.id).localeCompare(String(right.id))
  })
  return out
}
export function executionOf(row, task) {
  const run = row.evidence
  const last = run ? 'Run ' + dateTimeLabel(run.finishedAt) + (run.exitCode === 0 ? ' passed' : ' failed') : ''
  const lost = row.planEvidence?.state === 'failed'
  const proven = isProven(row)
  const state = row.draft ? 'Draft' : proven ? 'Proven' : row.status === 'violated' ? 'Violated'
    : row.status === 'deferred' ? 'Deferred' : task ? 'Active' : run ? 'Checked' : 'Remaining'
  const reason = lost ? 'Evidence no longer valid' : row.status === 'violated' ? 'The check found a violation'
    : row.status === 'deferred' ? row.deferral?.reason || 'Owner decision'
    : !row.capability ? 'Missing capability' : proven ? '' : run ? 'No accepted run covers all criteria' : 'No accepted run'
  if (row.draft) return { state, detail: 'Awaiting owner confirmation' + (run ? ' · Last check ' + (run.exitCode === 0 ? 'passed' : 'failed') : '') }
  return { state, detail: [task && ('Task ' + task.id), last, reason].filter(Boolean).join(' · ') }
}

export function RequirementRow({ row, selected, onToggle, editor, task, onQuickAction }) {
  const covered = new Set(row.covered)
  const { state, detail } = executionOf(row, task ?? row.workingTask)
  const criteriaCount = Array.isArray(row.criteria) ? row.criteria.length : Number(row.criteria ?? 0)
  const tone = row.draft ? 'draft' : requirementTone(row.status)
  const act = (action) => {
    if (typeof onQuickAction === 'function') onQuickAction(action)
    else if (action !== 'confirm-draft' && typeof onToggle === 'function') onToggle(row.key)
  }
  const quick = (action, label, extra = {}) => h('button', {
    key: action, type: 'button', className: 'ps-btn small',
    onClick: (event) => { event.stopPropagation(); act(action) },
    ...extra,
  }, label)
  const buttonRef = useRef(null)
  const wasOpen = useRef(selected)
  useEffect(() => {
    // Esc or Cancel unmounts the editor; focus returns to the row that opened it.
    if (wasOpen.current === true && selected !== true && buttonRef.current !== null && typeof buttonRef.current.focus === 'function') buttonRef.current.focus()
    wasOpen.current = selected
  }, [selected])
  const meta = [
    !row.draft && h('span', { key: 'tier', className: 'ps-tier ' + row.tier }, requirementTierLabel(row.tier)),
    row.debt ? h('span', { key: 'debt', className: 'ps-debtchip' }, 'Debt') : null,
    !row.draft && h('span', { key: 'criteria' }, 'Criteria: ' + criteriaCount + (row.evidence ? ', covered: ' + covered.size : '')),
  ].filter(Boolean)
  return h('li', { className: 'ps-reqitem ps-tone-' + tone + (selected ? ' open' : '') },
    h('button', {
      ref: buttonRef,
      type: 'button',
      className: 'ps-reqrow' + (selected ? ' sel' : ''),
      'aria-expanded': selected ? 'true' : 'false',
      'aria-controls': selected ? 'ps-reqeditor-' + row.key : undefined,
      onClick: () => onToggle(row.key),
      title: (selected ? 'Collapse requirement' : 'Open requirement') + (detail ? ' · ' + detail : ''),
    },
    h('span', { className: 'ps-reqline1' },
      h('strong', { className: 'ps-execution' }, state),
      h('span', { className: 'ps-reqtitle' }, row.title),
      h('code', { className: 'ps-reqid' }, row.reqId === null ? row.id : row.reqId),
      h('span', { className: 'ps-reqchevron' }, selected ? 'Collapse' : 'Details'),
    ),
    h('span', { className: 'ps-reqline2' }, meta.flatMap((item, index) => index === 0 ? [item] : [h('span', { key: 'sep' + index, className: 'ps-reqsep', 'aria-hidden': 'true' }, '·'), item])),
    ),
    h('div', { className: 'ps-reqquick', role: 'group', 'aria-label': 'Quick actions for requirement ' + row.id },
      quick('open', 'Open'),
      quick('edit', 'Edit'),
      row.draft ? quick('confirm-draft', 'Confirm draft') : null,
      quick('cases', 'Cases'),
      quick('change-status', 'Change status'),
    ),
    selected ? h('div', { id: 'ps-reqeditor-' + row.key, className: 'ps-reqeditor-slot' }, editor) : null,
  )
}

/* THE REQUIREMENTS SCREEN, version A: the kicker, the filter row and the same bordered rows
   with the type chip, the analysis status, criteria and the task/test counters. */
export const REQUIREMENT_STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'unverified', label: 'Not proven' },
  { id: 'violated', label: 'Violated' },
  { id: 'proven', label: 'Proven' },
  { id: 'deferred', label: 'Deferred' },
  { id: 'withdrawn', label: 'Retired' },
  { id: 'superseded', label: 'Superseded' },
  { id: 'debt', label: 'Debt only' },
]
export const REQUIREMENT_TIER_FILTERS = [
  { id: 'all', label: 'Any priority' },
  { id: 'must', label: 'Must' },
  { id: 'normal', label: 'Normal' },
  { id: 'backlog', label: 'Later' },
]

export function RequirementsMode({ rows, data, analysisState, selection, onReload, selectedReqId, expandedKey, coverage, busy, notice, onToggle, onClose, onSave, cases, onConfirmDraft, onStartWork, onOpenRequirement, onFilter, onOpenDocument, onOpenMode, remote, sessionId, onRetire, onAcceptRun, onCloseByDecision }) {

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState('old')
  const [cardSection, setCardSection] = useState('Edit')
  const filtered = filterRequirementRows(rows, { q: query, status: status === 'debt' ? 'all' : status, debt: status === 'debt', sort })
  const total = rows.length
  const summary = 'Showing ' + filtered.length + ' of ' + total
  const reset = () => { setQuery(''); setStatus('all'); setSort('old') }
  const quick = (row, action) => {
    if (action === 'confirm-draft') {
      if (typeof onConfirmDraft === 'function') onConfirmDraft(row)
      return
    }
    const section = action === 'cases' ? 'Cases' : action === 'change-status' ? 'Change status' : 'Edit'
    setCardSection(section)
    if (expandedKey !== row.key && typeof onToggle === 'function') onToggle(row.key)
  }
  const groupOf = (row) => row.status === 'proven' ? 'proven'
    : row.status === 'deferred' ? 'deferred'
      : row.status === 'withdrawn' || row.status === 'superseded' ? 'closed'
        : 'attention'
  const groupWords = {
    attention: ['Needs work', 'warn'],
    deferred: ['Deferred', 'warn'],
    proven: ['Proven', 'ok'],
    closed: ['Closed', 'muted'],
  }
  const groups = ['attention', 'deferred', 'proven', 'closed'].map((id) => ({
    id, label: groupWords[id][0], tone: groupWords[id][1], rows: filtered.filter((row) => groupOf(row) === id),
  })).filter((group) => group.rows.length > 0)
  const issue = selection !== undefined && selection !== null && (selection.phase === 'unavailable' || selection.phase === 'diverged') ? String(selection.reason ?? 'the source is incomplete') : null
  const counts = selection?.counts ?? null
  const archivedRows = Array.isArray(selection?.archived) ? selection.archived : []
  const closedRows = Array.isArray(selection?.closed) ? selection.closed : []
  const issueBlock = issue === null ? null : h('div', { className: 'ps-callout warn', role: 'alert' }, h('p', null, 'Some details may be outdated. Refresh to read saved changes. ' + issue), typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload }, 'Refresh') : null)
  const countsLine = counts === null ? null : h('p', { className: 'ps-meta' }, (counts.active ? 'Proven ' + counts.proven + ' of ' + counts.active : 'No confirmed requirements') + ' · Drafts: ' + counts.drafts)
  const sideRows = (label, entries, kind) => entries.length === 0 ? null : h('details', { className: 'ps-fold' },
    h('summary', null, label + ' (' + entries.length + ')'),
    h('ul', { className: 'ps-planlist' }, entries.map((row) => h('li', { key: row.key }, h('code', null, row.id), ' ', h('span', null, row.title), h('span', { className: 'ps-meta' }, ' · ' + String(row.status ?? '') + (kind === 'archive' ? ' · ' + String(row.archiveReason || row.archivedAt || '') : ''))))))
  const side = [sideRows('Archive', archivedRows, 'archive'), sideRows('Retired and superseded', closedRows, 'closed')]
  return h('div', null,

    analysisState !== null && analysisState !== undefined ? h(Alert, { code: analysisState.code }, analysisState.message) : null,
    issueBlock,
    countsLine,

    h('div', { className: 'ps-reqfilter', role: 'search', 'aria-label': 'Filter requirements' },
      h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'),
        h('input', { type: 'search', value: query, placeholder: 'id, text, capability', onChange: (event) => setQuery(event.target.value) })),
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: status, onChange: (event) => setStatus(event.target.value) },
          REQUIREMENT_STATUS_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Order'),
        h('select', { value: sort, onChange: (event) => setSort(event.target.value) },
          REQUIREMENT_SORTS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('button', { type: 'button', className: 'ps-btn small', onClick: reset }, 'Reset'),
      h('p', { className: 'ps-summary', role: 'status', 'aria-live': 'polite' }, summary),
    ),
    h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
    h('details', { className: 'ps-legend' },
      h('summary', null, 'Status and debt'),
      h('ul', null, REQUIREMENT_LEGEND.map((entry) => h('li', { key: entry.status }, h('b', null, requirementStatusLabel(entry.status)), ': ' + entry.meaning))),
      h('p', { className: 'ps-meta' }, 'Debt is not a status: it is unverified and violated, plus a deferral whose date has passed, unless the weight is backlog.'),
    ),
    filtered.length === 0
      ? h(Empty, { title: 'No matches' }, h('p', null, 'Clear the filter. Total requirements: ' + total + '.'))
      : groups.map((group) => h('section', { key: group.id, className: 'ps-reqgroup ps-tone-' + group.tone },
          h('h3', null, group.label + ' · ' + group.rows.length),
          h('ul', { className: 'ps-reqlist' }, group.rows.map((row) => h(RequirementRow, {
            key: row.key,
            row,
            data,
            selected: expandedKey === row.key,
            onToggle,
            onQuickAction: (action) => quick(row, action),
            editor: expandedKey !== row.key ? null : !row.record ? h('p', null, 'Requirement unavailable. Refresh to try again.') : h(RequirementCard, {
              row,
              coverage,
              busy,
              notice,
              remote,
              sessionId,
              onOpenMode,
              onReload,
              onOpenDocument,
              onRetire,
              onAcceptRun,
              onCloseByDecision,
              onClose: () => onClose(row.key),
              onSave,
              cases, requirements: rows,
              onStartWork,
              onOpenRequirement,
              onFilter,
              onConfirmDraft,
              initialSection: cardSection,
            }),
          }))))),
    selectedReqId === null ? null : h('p', { className: 'ps-meta' }, h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(null) }, 'Clear requirement filter')),
    ...side,
  )
}

/**
 * WHAT THE CARD SAYS ABOUT THE PROOF NOW. The projection carries one row per case, so one
 * requirement can have several rows (a verified case and a stale one); the card shows every
 * row instead of inventing an aggregate the matrix does not have. A missing, incomplete or
 * unread projection is NOT MEASURED: an empty evidence block would read as "no proof", which
 * the panel cannot know.
 */
export function statusExplanation(row) {
  switch (row.status) {
    case 'proven': return 'An accepted run covers every live criterion.'
    case 'unverified': return 'No accepted run covers the live criteria.'
    case 'violated': return 'A measured run failed a live criterion on the checked build.'
    case 'deferred': return deferralOverdue(row) ? 'The owner deferred it until a date that has passed; it is back in debt.' : 'The owner deferred it until a date in the future.'
    case 'withdrawn': return 'The owner withdrew it; the quote records the decision.'
    case 'superseded': return 'Another requirement replaced it.'
    default: return 'The status is not recognized; the panel does not guess what it means.'
  }
}


export { CASE_RECORD_CACHE, COVERAGE_REASON_LABELS, COVERAGE_RUN_STATE_LABELS, COVERAGE_STATE_LABELS, CaseLimit, RequirementEvidence, caseCacheKey, coverageReasonOf, evidenceEntryOfRun, requirementCoverageOf } from './requirements/coverage.mjs'
export { CaseForm, RequirementCard, RequirementForm } from './requirements/card-forms.mjs'
