/* Requirements screen and its cards, filters and edit/intake controls. */
import { REQUIREMENT_LEGEND, dateTimeLabel, deferralOverdue, requirementStatusLabel, requirementTierLabel } from './store/requirement-rows.mjs'
import { isProven } from './store/selection.mjs'
import { h, useEffect, useState } from './core.mjs'
import { Alert, Empty, RequirementNotice } from './components.mjs'
import { RequirementCard, RequirementDelete } from './requirements/card-forms.mjs'
import { selectRows } from './list-rule.mjs'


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
  { id: 'new', label: 'Newest first' },
]
export const REQUIREMENT_STATUS_RANK = { violated: 0, unverified: 1, deferred: 2, proven: 3, withdrawn: 4, superseded: 5 }
export const TIER_RANK = { must: 0, normal: 1, backlog: 2 }

/** Filter and order the analysis rows; a copy, never the input. */
export function filterRequirementRows(rows, filters = {}) {
  const status = String(filters.status ?? 'all')
  const tier = String(filters.tier ?? 'all')
  const debtOnly = filters.debt === true
  const kept = (Array.isArray(rows) ? rows : []).filter((row) => {
    if (tier !== 'all' && row.tier !== tier) return false
    if (debtOnly && row.debt !== true) return false
    return true
  })
  return selectRows(kept, {
    direction: String(filters.sort ?? 'old') === 'new' ? 'new' : 'old',
    status: status === 'draft' ? 'draft' : status,
    query: filters.q ?? '',
  }, {
    timeOf: (row) => row.updatedAt ?? row.record?.updatedAt ?? row.createdAt,
    statusOf: (row) => row.draft === true ? 'draft' : row.status,
    keyOf: (row) => row.key ?? row.id,
  })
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

export function RequirementRow({ row, selected, onToggle, editor, task, onQuickAction, notice }) {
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
  const meta = [
    !row.draft && h('span', { key: 'tier', className: 'ps-tier ' + row.tier }, requirementTierLabel(row.tier)),
    row.debt ? h('span', { key: 'debt', className: 'ps-debtchip' }, 'Debt') : null,
    !row.draft && h('span', { key: 'criteria' }, 'Criteria: ' + criteriaCount + (row.evidence ? ', covered: ' + covered.size : '')),
  ].filter(Boolean)
  return h('li', { className: 'ps-reqitem ps-tone-' + tone + (selected ? ' open' : '') },
    h('div', { className: 'ps-reqrow' + (selected ? ' sel' : ''), title: detail, tabIndex: -1, 'data-req-key': row.key },
      h('span', { className: 'ps-reqline1' },
        h('strong', { className: 'ps-execution' }, state),
        h('span', { className: 'ps-reqtitle' }, row.title),
        h('code', { className: 'ps-reqid' }, row.reqId === null ? row.id : row.reqId),
      ),
      h('span', { className: 'ps-reqline2' }, meta.flatMap((item, index) => index === 0 ? [item] : [h('span', { key: 'sep' + index, className: 'ps-reqsep', 'aria-hidden': 'true' }, '·'), item])),
    ),
    h('div', { className: 'ps-reqquick', role: 'group', 'aria-label': 'Quick actions for requirement ' + row.id },
      quick('edit', 'Edit'),
      row.draft ? quick('confirm-draft', 'Confirm draft') : null,
      quick('change-status', 'Change status'),
      quick('delete', 'Delete'),
    ),
    // A refusal of this row's own action stays at the row; a card that is open already
    // renders the same notice inside itself, so only the closed row needs this copy.
    selected ? null : h(RequirementNotice, { notice, cardOpen: false }),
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

export function RequirementsMode({ rows, data, analysisState, selection, onReload, selectedReqId, expandedKey, coverage, busy, notice, onToggle, onClose, onSave, cases, onConfirmDraft, onStartWork, onOpenRequirement, onOpenDocument, onOpenMode, onOpenEntity, onFilter, remote, sessionId, onRetire, onAcceptRun, onCloseByDecision, listState, onListState }) {

  const [query, setQuery] = useState(listState?.query ?? '')
  const [status, setStatus] = useState(listState?.status ?? 'all')
  const [sort, setSort] = useState(listState?.direction === 'new' ? 'new' : 'old')
  const rememberList = (patch) => { if (typeof onListState === 'function') onListState(patch) }
  useEffect(() => {
    const saved = listState?.selectedKey
    if (typeof saved === 'string' && saved !== '' && expandedKey !== saved && typeof onToggle === 'function') onToggle(saved)
  }, [])
  const toggleRow = (key) => {
    const next = expandedKey === key ? null : key
    rememberList({ selectedKey: next })
    if (typeof onToggle === 'function') onToggle(key)
  }
  const retireAndFocus = async (row, reason, confirm) => {
    const result = typeof onRetire === 'function' ? await onRetire(row, reason, confirm) : { ok: false }
    if (result?.ok === true) {
      const keys = filtered.map((entry) => entry.key)
      const at = keys.indexOf(row.key)
      const neighbor = keys[at + 1] ?? keys[at - 1] ?? null
      if (neighbor !== null) rememberList({ selectedKey: neighbor })
      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        window.setTimeout(() => {
          const nodes = Array.from(document.querySelectorAll('[data-req-key]'))
          const index = nodes.findIndex((node) => node.getAttribute('data-req-key') === row.key)
          const target = nodes[index + 1] ?? nodes[index - 1] ?? null
          if (target !== null && typeof target.focus === 'function') target.focus()
        }, 0)
      }
    }
    return result
  }
  const [cardSection, setCardSection] = useState('Edit')
  const [deleteKey, setDeleteKey] = useState(null)
  const filtered = filterRequirementRows(rows, { q: query, status: status === 'debt' ? 'all' : status, debt: status === 'debt', sort })
  const total = rows.length
  const summary = 'Showing ' + filtered.length + ' of ' + total
  const reset = () => { setQuery(''); setStatus('all'); setSort('old'); rememberList({ query: '', status: 'all', direction: 'old' }) }
  const quick = (row, action) => {
    if (action === 'confirm-draft') {
      if (typeof onConfirmDraft === 'function') onConfirmDraft(row)
      return
    }
    if (action === 'delete') {
      setDeleteKey(row.key)
      if (expandedKey !== row.key && typeof onToggle === 'function') onToggle(row.key)
      return
    }
    if (action === 'edit' && typeof onOpenEntity === 'function') {
      const reqId = row.reqId ?? null
      // A row with no REQ mirror has no state file: hand the analysis row to the drawer.
      onOpenEntity(reqId ?? row.id, reqId === null ? row : null)
      return
    }
    setCardSection(action === 'change-status' ? 'Change status' : 'Edit')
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
        h('input', { type: 'search', value: query, placeholder: 'id, text, capability', onChange: (event) => { setQuery(event.target.value); rememberList({ query: event.target.value }) } })),
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: status, onChange: (event) => { setStatus(event.target.value); rememberList({ status: event.target.value }) } },
          REQUIREMENT_STATUS_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Order'),
        h('select', { value: sort, onChange: (event) => { setSort(event.target.value); rememberList({ direction: event.target.value }) } },
          REQUIREMENT_SORTS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('button', { type: 'button', className: 'ps-btn small', onClick: reset }, 'Reset'),
      h('p', { className: 'ps-summary', role: 'status', 'aria-live': 'polite' }, summary),
    ),
    h(RequirementNotice, { notice: notice?.rowKey === undefined ? notice : null, cardOpen: expandedKey !== null }),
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
            onToggle: toggleRow,
            onQuickAction: (action) => quick(row, action),
            notice: notice?.rowKey === row.key ? notice : null,
            editor: expandedKey !== row.key ? null : deleteKey === row.key ? h(RequirementDelete, {
              row,
              onRetire: retireAndFocus,
              onCancel: () => { setDeleteKey(null); if (typeof onClose === 'function') onClose() },
            }) : !row.record ? h('p', null, 'Requirement unavailable. Refresh to try again.') : h(RequirementCard, {
              row,
              coverage,
              busy,
              notice: notice?.rowKey === undefined || notice.rowKey === row.key ? notice : null,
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
export { CaseForm, RequirementCard, RequirementDelete, RequirementForm } from './requirements/card-forms.mjs'
