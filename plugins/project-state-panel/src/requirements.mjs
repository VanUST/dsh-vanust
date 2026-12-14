/* Requirements screen and its cards, filters and edit/intake controls. */
import { h, useEffect, useRef, useState } from './core.mjs'
import { REQUIREMENT_LEGEND, dateRu, dateTimeRu, deferralOverdue, errorText, intakeDraftRequest, readJson, removeCase, requirementEditChanges, requirementOwnerNeed, requirementProofState, requirementStatusRu, requirementTierRu, runCaseCommand, saveCase, shortHash, shortValue } from './store.mjs'
import { Alert, Empty, RequirementNotice, Status } from './components.mjs'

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
  { id: 'old', label: 'oldest first' },
  { id: 'must', label: 'must first' },
  { id: 'status', label: 'by status' },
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
    if (status !== 'all' && row.status !== status) return false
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

/**
 * ONE REQUIREMENT ROW, FROM THE ANALYSIS RECORD (DEC-PANEL-1). The row is a button that opens
 * the requirement card; the status, weight, source, criteria coverage, proof state and the
 * owner's next action are on the line, so the list answers the four questions without a card.
 */
/**
 * ONE REQUIREMENT CARD, the approved prototype row: title and id on the first line, the
 * status/weight/debt chips and the meta line (criteria, covered, source, proof or deferral)
 * on the second, and what the owner needs underneath. The same card is used by the Plan
 * groups; the working task is an optional meta item there.
 */
export function RequirementRow({ row, selected, onToggle, editor, task }) {
  const covered = new Set(row.covered)
  // A LINE DRAWN FROM state/views/plan.json carries its own proof word and a criterion COUNT;
  // the record's row carries the criteria themselves. One row, two sources, no second truth.
  const proof = row.proofLabel ?? requirementProofState(row)
  const criteriaCount = Array.isArray(row.criteria) ? row.criteria.length : Number(row.criteria ?? 0)
  const buttonRef = useRef(null)
  const wasOpen = useRef(selected)
  useEffect(() => {
    // Esc or Cancel unmounts the editor; focus returns to the row that opened it.
    if (wasOpen.current === true && selected !== true && buttonRef.current !== null && typeof buttonRef.current.focus === 'function') buttonRef.current.focus()
    wasOpen.current = selected
  }, [selected])
  const meta = [
    h(Status, { key: 'status', status: row.status }),
    h('span', { key: 'tier', className: 'ps-tier ' + row.tier }, requirementTierRu(row.tier)),
    row.debt ? h('span', { key: 'debt', className: 'ps-debtchip' }, 'In debt') : null,
    h('span', { key: 'criteria' }, 'Criteria: ' + criteriaCount + (row.evidence === null ? '' : ', covered ' + covered.size)),
    row.source === undefined ? null : h('span', { key: 'source' }, 'Source: ' + (row.source.by === 'owner' ? 'owner' : 'agent')),
    h('span', { key: 'proof' }, proof),
    task === null || task === undefined ? null : h('span', { key: 'task' }, 'In progress: ' + String(task.id) + ' (' + String(task.status) + ')'),
  ].filter(Boolean)
  return h('li', { className: 'ps-reqitem' + (selected ? ' open' : '') },
    h('button', {
      ref: buttonRef,
      type: 'button',
      className: 'ps-reqrow' + (selected ? ' sel' : ''),
      'aria-expanded': selected ? 'true' : 'false',
      'aria-controls': 'ps-reqeditor-' + row.key,
      onClick: () => onToggle(row.key),
      title: selected ? 'Collapse the requirement' : 'Expand the requirement and edit it here',
    },
    h('span', { className: 'ps-reqline1' },
      h('span', { className: 'ps-reqtitle' }, row.title),
      h('code', { className: 'ps-reqid' }, row.reqId === null ? row.id : row.reqId),
      h('span', { className: 'ps-reqchevron', 'aria-hidden': 'true' }, selected ? '▾' : '▸'),
    ),
    h('span', { className: 'ps-reqline2' }, meta.flatMap((item, index) => index === 0 ? [item] : [h('span', { key: 'sep' + index, className: 'ps-reqsep', 'aria-hidden': 'true' }, '·'), item])),
    ),
    selected ? h('div', { id: 'ps-reqeditor-' + row.key, className: 'ps-reqeditor-slot' }, editor) : null,
  )
}

/* THE REQUIREMENTS SCREEN, version A: the kicker, the filter row and the same bordered rows
   with the type chip, the analysis status, criteria and the task/test counters. */
export const REQUIREMENT_STATUS_FILTERS = [
  { id: 'all', label: 'All statuses' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'violated', label: 'Violated' },
  { id: 'proven', label: 'Proven' },
  { id: 'deferred', label: 'Deferred' },
  { id: 'withdrawn', label: 'Withdrawn' },
  { id: 'superseded', label: 'Superseded' },
]
export const REQUIREMENT_TIER_FILTERS = [
  { id: 'all', label: 'Any weight' },
  { id: 'must', label: 'Must' },
  { id: 'normal', label: 'Normal' },
  { id: 'backlog', label: 'Backlog' },
]

export function RequirementsMode({ rows, data, analysisState, selectedReqId, expandedKey, coverage, busy, notice, onToggle, onClose, onSave, onIntake, onStartWork, onOpenRequirement, onFilter, remote, sessionId, onCreateRequirement, onCreateInitiative, onRetire, onAcceptRun, onCloseByDecision }) {
  // MANUAL CONTROL (MC-1, MC-3): the two forms live above the list, in the page, and never
  // cover a row. One form at a time, so the panel stays readable.
  const [form, setForm] = useState(null)
  const [formBusy, setFormBusy] = useState(false)
  const [formNotice, setFormNotice] = useState(null)
  const initiatives = Array.isArray(data?.analysis) ? data.analysis.map((record) => String(record?.id ?? '')).filter((id) => id !== '') : []
  const submitForm = (draft) => {
    const call = form === 'initiative' ? onCreateInitiative : onCreateRequirement
    if (typeof call !== 'function') { setFormNotice('this build has no writer for that form'); return }
    setFormBusy(true)
    setFormNotice(null)
    Promise.resolve(call(draft)).then((result) => {
      setFormBusy(false)
      if (result?.ok === true) { setForm(null); setFormNotice(null) }
      else setFormNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the change was refused'))
    }, (error) => { setFormBusy(false); setFormNotice(errorText(error)) })
  }
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [tier, setTier] = useState('all')
  const [debtOnly, setDebtOnly] = useState(false)
  const [sort, setSort] = useState('old')
  const [intakeOpen, setIntakeOpen] = useState(false)
  const [intakeInitiative, setIntakeInitiative] = useState('')
  const [intakeText, setIntakeText] = useState('')
  const [intakeQuote, setIntakeQuote] = useState('')
  const [intakeBusy, setIntakeBusy] = useState(false)
  const [intakeNotice, setIntakeNotice] = useState(null)
  const records = Array.isArray(data?.analysis) ? data.analysis : []
  const intakeRecord = records.find((record) => String(record.id) === intakeInitiative) ?? records[0] ?? null
  const submitIntake = async (event) => {
    event.preventDefault()
    if (typeof onIntake !== 'function' || intakeRecord === null || intakeBusy) return
    setIntakeBusy(true)
    setIntakeNotice(null)
    const result = await onIntake(intakeDraftRequest({ initiative: String(intakeRecord.id), text: intakeText, quote: intakeQuote }))
    setIntakeBusy(false)
    if (result.ok === true) {
      setIntakeText('')
      setIntakeQuote('')
      setIntakeOpen(false)
      setIntakeNotice({ tone: 'ok', text: 'Draft created in ' + String(intakeRecord.id) + '. It stays a draft until the analysis service sees a checkable basis.' })
    } else {
      setIntakeNotice({ tone: 'bad', code: result.code, text: result.message })
    }
  }
  const filtered = filterRequirementRows(rows, { q: query, status, tier, debt: debtOnly, sort })
  const total = rows.length
  const hidden = total - filtered.length
  const summary = total === 0
    ? 'The analysis records name no requirement.'
    : (filtered.length === 0
       ? 'No requirement matches the filter. Clear it to see all ' + total + '.'
       : 'Showing ' + filtered.length + ' of ' + total + (hidden > 0 ? ', hidden ' + hidden : '') + '.')
  const reset = () => { setQuery(''); setStatus('all'); setTier('all'); setDebtOnly(false); setSort('old') }
  if (total === 0) {
    return h('div', null,
      h('p', { className: 'ps-kicker' }, 'Requirements'),
      analysisState !== null && analysisState !== undefined ? h(Alert, { code: analysisState.code }, analysisState.message) : null,
      h(Empty, { title: 'The analysis records have no requirements' }, h('p', null, 'The panel reads docs/analysis/*.json. Without a record there is nothing to show; the REQ register is only a mirror of that record, never a second source.'),
        analysisState !== null && analysisState !== undefined ? null : h('p', { className: 'ps-meta' }, 'Expected docs/analysis/<initiative>.json, written by the analysis service.')),
    )
  }
  return h('div', null,
    h('div', { className: 'ps-topline' },
      h('p', { className: 'ps-kicker' }, 'Requirements'),
      h('div', { className: 'ps-rowbtns' },
        // ONE ADD ACTION, ONE PLACE: the primary button opens the form; the owner's own words
        // are a way into the same form, not a second button under the counter.
        h('button', { type: 'button', className: 'ps-btn primary small', 'aria-expanded': form === 'requirement', disabled: typeof onCreateRequirement !== 'function', onClick: () => { setFormNotice(null); setIntakeOpen(false); setForm(form === 'requirement' ? null : 'requirement') } }, 'New requirement'),
        h('button', { type: 'button', className: 'ps-btn small', 'aria-expanded': form === 'initiative', disabled: typeof onCreateInitiative !== 'function', onClick: () => { setFormNotice(null); setIntakeOpen(false); setForm(form === 'initiative' ? null : 'initiative') } }, 'New initiative'),
      ),
    ),
    analysisState !== null && analysisState !== undefined ? h(Alert, { code: analysisState.code }, analysisState.message) : null,
    form === null ? null : h(RequirementForm, { mode: form, initiatives, busy: formBusy, notice: formNotice, onCancel: () => { setForm(null); setFormNotice(null) }, onSubmit: submitForm }),
    h('div', { className: 'ps-toolbar' },
      h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'),
        h('input', { type: 'search', value: query, placeholder: 'id, text, capability', onChange: (event) => setQuery(event.target.value) })),
    ),
    h('div', { className: 'ps-filterline' },
      h('p', { className: 'ps-summary', role: 'status', 'aria-live': 'polite' }, summary),
      h('div', { className: 'ps-rowbtns' },
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: status, onChange: (event) => setStatus(event.target.value) },
          REQUIREMENT_STATUS_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Weight'),
        h('select', { value: tier, onChange: (event) => setTier(event.target.value) },
          REQUIREMENT_TIER_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('label', { className: 'ps-field ps-check' }, h('input', { type: 'checkbox', checked: debtOnly, onChange: (event) => setDebtOnly(event.target.checked) }), h('span', null, 'Only debt')),
      h('label', { className: 'ps-field' }, h('span', null, 'Order'),
        h('select', { value: sort, onChange: (event) => setSort(event.target.value) },
          REQUIREMENT_SORTS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
      h('button', { type: 'button', className: 'ps-btn small', onClick: reset }, 'Reset'),
      ),
    ),
    h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
    intakeNotice === null ? null : h(Alert, { code: intakeNotice.code ?? undefined }, intakeNotice.text),
    intakeOpen ? h('form', { className: 'ps-intake', onSubmit: submitIntake },
      h('label', { className: 'ps-field' }, h('span', null, 'Initiative'),
        h('select', { value: intakeRecord === null ? '' : String(intakeRecord.id), onChange: (event) => setIntakeInitiative(event.target.value), disabled: records.length === 0 },
          records.map((record) => h('option', { key: String(record.id), value: String(record.id) }, String(record.id) + ' — ' + String(record.title ?? ''))))),
      h('label', { className: 'ps-field' }, h('span', null, 'Requirement text'), h('textarea', { rows: 3, value: intakeText, onChange: (event) => setIntakeText(event.target.value), placeholder: 'what must be true' })),
      h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: intakeQuote, onChange: (event) => setIntakeQuote(event.target.value), placeholder: 'your words, verbatim' })),
      h('p', { className: 'ps-meta' }, 'The draft keeps your quote. Confirming it is your approval: the quote is recorded as your basis.'),
      h('div', { className: 'ps-rowbtns' },
        h('button', { type: 'submit', className: 'ps-btn primary', disabled: intakeBusy || intakeRecord === null || intakeText.trim() === '' || intakeQuote.trim() === '' }, intakeBusy ? 'Creating…' : 'Create draft'),
        h('button', { type: 'button', className: 'ps-btn', onClick: () => setIntakeOpen(false) }, 'Cancel')),
    ) : null,
    h('details', { className: 'ps-legend' },
      h('summary', null, 'What the statuses and debt mean'),
      h('ul', null, REQUIREMENT_LEGEND.map((entry) => h('li', { key: entry.status }, h('b', null, requirementStatusRu(entry.status)), ': ' + entry.meaning))),
      h('p', { className: 'ps-meta' }, 'Debt is not a status: it is unverified and violated, plus a deferral whose date has passed, unless the weight is backlog.'),
    ),
    filtered.length === 0
      ? h(Empty, { title: 'No requirement matches' }, h('p', null, 'Clear the filter to see all ' + total + '.'))
      : h('ul', { className: 'ps-reqlist' }, filtered.map((row) => h(RequirementRow, {
          key: row.key,
          row,
          data,
          selected: expandedKey === row.key,
          onToggle,
          editor: expandedKey === row.key
            ? h(RequirementCard, {
                row,
                coverage,
                busy,
                notice,
                remote,
                sessionId,
                onRetire,
                onAcceptRun,
                onCloseByDecision,
                onClose: () => onClose(row.key),
                onSave,
                onIntake,
                onStartWork,
                onOpenRequirement,
                onFilter,
              })
            : null,
        }))),
    selectedReqId === null ? null : h('p', { className: 'ps-meta' }, h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(null) }, 'Clear the requirement filter')),
  )
}

/**
 * WHAT THE CARD SAYS ABOUT THE PROOF NOW. The projection carries one row per case, so one
 * requirement can have several rows (a verified case and a stale one); the card shows every
 * row instead of inventing an aggregate the matrix does not have. A missing, incomplete or
 * unread projection is NOT MEASURED: an empty evidence block would read as "no proof", which
 * the panel cannot know.
 */
export function requirementCoverageOf(coverage, row) {
  if (coverage === null || typeof coverage !== 'object') {
    return { measured: false, message: 'Not measured — the coverage projection is not read yet.' }
  }
  if (coverage.phase === 'unavailable') {
    return { measured: false, message: 'Not measured — the coverage projection is unavailable: ' + String(coverage.message ?? coverage.code ?? 'reason not recorded') }
  }
  if (coverage.phase !== 'ready' && coverage.phase !== 'refreshing') {
    return { measured: false, message: 'Reading the coverage projection…' }
  }
  const value = coverage.value
  if (value === null || typeof value !== 'object' || value.complete !== true || !Array.isArray(value.rows)) {
    return { measured: false, message: 'Not measured — the coverage projection is incomplete.' }
  }
  const rows = value.rows.filter((entry) => entry !== null && typeof entry === 'object'
    && String(entry.initiative) === String(row?.initiative)
    && String(entry.requirementId) === String(row?.id))
  if (rows.length === 0) {
    return { measured: false, message: 'Not measured — the coverage projection has no row for ' + String(row?.initiative) + '#' + String(row?.id) + '.' }
  }
  return { measured: true, rows }
}

/** The record's evidence entry for one run id, when the trace still carries that run. */
export function evidenceEntryOfRun(record, requirementId, runId) {
  if (runId === '') return null
  for (const row of Array.isArray(record?.trace) ? record.trace : []) {
    if (row === null || typeof row !== 'object' || String(row.requirementId ?? '') !== String(requirementId)) continue
    for (const task of Array.isArray(row.tasks) ? row.tasks : []) {
      for (const entry of Array.isArray(task?.evidence) ? task.evidence : []) {
        if (entry !== null && typeof entry === 'object' && !Array.isArray(entry) && String(entry.runId ?? '') === runId) return entry
      }
    }
  }
  return null
}

/*
 * THE PROJECTION'S WORDS ARE CODES; THE OWNER READS RUSSIAN. `uncovered`, `not run` and
 * `no active case` come from state/views/coverage.json and stay the identifiers they are; the
 * card shows the meaning and keeps the code in the title, so a report can still quote it.
 */
export const COVERAGE_STATE_RU = { uncovered: 'not covered', verified: 'proven', stale: 'stale', failing: 'failing', flaky: 'flaky', superseded: 'superseded', retired: 'removed', unknown: 'unknown' }
export const COVERAGE_RUN_STATE_RU = { 'not run': 'not run', passed: 'passing', failed: 'failing', stale: 'stale' }
export const COVERAGE_REASON_RU = { 'no active case': 'no live case', 'criterion link': 'criterion link' }

/** The row's own reason, or the project's meaning of stale when the projection gives none. */
export function coverageReasonOf(entry) {
  const reason = String(entry?.reason ?? '').trim()
  if (reason !== '') return COVERAGE_REASON_RU[reason] ?? reason
  if (String(entry?.state ?? '') === 'stale') return 'the checked files changed since the last run'
  return ''
}

/*
 * THE CASE'S OWN LIMIT, READ FROM THE CASE FILE. A case records what it does NOT cover
 * (failsWhen), how it is triggered and what it is compared against (oracle). The panel used to
 * retell none of it, so "proven" read as "proven for everything". One read per WORKSPACE and
 * case id per panel session: the same case id can exist in two workspaces with different bytes,
 * so a cache keyed by id alone would answer one workspace with another's file.
 */
export const CASE_RECORD_CACHE = new Map()
export const caseCacheKey = (sessionId, caseId) => String(sessionId ?? '') + '#' + String(caseId ?? '')
export function CaseLimit({ remote, sessionId, caseId }) {
  const key = caseCacheKey(sessionId, caseId)
  const cached = CASE_RECORD_CACHE.get(key)
  const [state, setState] = useState(() => (cached === undefined ? { phase: 'loading' } : { phase: 'ready', record: cached }))
  // MC-2: the same block edits and deletes the case through the library's own ops.
  const [editing, setEditing] = useState(false)
  const [caseBusy, setCaseBusy] = useState(false)
  const [caseNotice, setCaseNotice] = useState(null)
  const [revision, setRevision] = useState(0)
  const [deprecating, setDeprecating] = useState(false)
  const [deprecated, setDeprecated] = useState(false)
  const [deprecateReason, setDeprecateReason] = useState('')
  const [caseRevision, setCaseRevision] = useState(null)
  const runDeprecate = () => {
    setCaseBusy(true)
    setCaseNotice(null)
    Promise.resolve(runCaseCommand(remote, sessionId, { op: 'deprecate', id: caseId, expectedRevision: Number(state.record?.revision ?? state.record?.rev ?? 0), reason: deprecateReason.trim() })).then((result) => {
      setCaseBusy(false)
      if (result?.ok === true) {
        // THE REVISION THE SERVICE ANSWERED WITH, not the one we sent: deprecate bumps it, and
        // a remove carrying the old revision is refused as stale by the library.
        const next = Number(result?.payload?.revision ?? result?.payload?.case?.revision ?? result?.payload?.record?.revision)
        if (Number.isSafeInteger(next)) setCaseRevision(next)
        setDeprecated(true)
        setDeprecating(false)
        setCaseNotice('Deprecated with a reason. Remove it now?')
        setRevision((value) => value + 1)
      }
      else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not deprecated'))
    }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
  }
  const confirmRemove = () => {
    setCaseBusy(true)
    setCaseNotice(null)
    Promise.resolve(runCaseCommand(remote, sessionId, { op: 'remove', id: caseId, expectedRevision: Number(caseRevision ?? state.record?.revision ?? state.record?.rev ?? 0) })).then((result) => {
      setCaseBusy(false)
      if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setDeprecated(false); setCaseNotice('Removed. The case is no longer read.'); setRevision((value) => value + 1) }
      else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not removed'))
    }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
  }
  useEffect(() => {
    if (CASE_RECORD_CACHE.has(key)) {
      setState({ phase: 'ready', record: CASE_RECORD_CACHE.get(key) })
      return undefined
    }
    if (remote === null || remote === undefined || typeof remote.workspaceFiles?.read !== 'function') {
      setState({ phase: 'error', message: 'this build cannot read the case file' })
      return undefined
    }
    let cancelled = false
    readJson(remote, sessionId, 'docs/cases/' + caseId + '.json').then(
      (result) => {
        if (cancelled) return
        if (result.ok !== true) {
          setState({ phase: 'error', message: result.missing === true ? 'the case file is missing' : (result.message ?? result.code ?? 'the case could not be read') })
          return
        }
        CASE_RECORD_CACHE.set(key, result.value)
        setState({ phase: 'ready', record: result.value })
      },
      (error) => { if (!cancelled) setState({ phase: 'error', message: errorText(error) }) },
    )
    return () => { cancelled = true }
  }, [remote, sessionId, caseId, key, revision])
  // NO LINE WHILE THE CASE FILE IS IN FLIGHT. A "Reading the case…" line under the panel
  // moved the card and read as the list jumping; the panel draws nothing for a read in
  // progress, so this block draws nothing either. The heading comes back with the data, so
  // the block never shows an empty title.
  if (state.phase === 'loading') return null
  if (state.phase !== 'ready') return h('p', { className: 'ps-meta', role: 'status' }, 'The case record could not be read: ' + state.message)
  const record = state.record ?? {}
  const trigger = String(record.trigger ?? '').trim()
  const failsWhen = String(record.failsWhen ?? '').trim()
  const oracle = String(record.oracle ?? '').trim()
  if (trigger === '' && failsWhen === '' && oracle === '') return h('p', { className: 'ps-meta' }, 'The case records no limit, no trigger and no oracle.')
  const submitCase = (draft) => {
    setCaseBusy(true)
    setCaseNotice(null)
    const expectedRevision = Number(state.record?.revision ?? state.record?.rev ?? caseRevision)
    Promise.resolve(saveCase(remote, sessionId, { ...draft, id: caseId, expectedRevision, requirement: String(record.requirement ?? '') })).then((result) => {
      setCaseBusy(false)
      if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setEditing(false); setCaseNotice('Saved. The case is re-read.'); setRevision((value) => value + 1) }
      else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not saved'))
    }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
  }
  const deleteCase = () => {
    setCaseBusy(true)
    setCaseNotice(null)
    Promise.resolve(removeCase(remote, sessionId, caseId)).then((result) => {
      setCaseBusy(false)
      if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setEditing(false); setCaseNotice('Deleted. The case is no longer read.'); setRevision((value) => value + 1) }
      else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not deleted'))
    }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
  }
  if (editing === true) {
    return h('div', null,
      h('h4', null, 'What the case does not cover'),
      h(CaseForm, { caseId, record, busy: caseBusy, notice: caseNotice, onCancel: () => setEditing(false), onSubmit: submitCase, onDelete: () => { setEditing(false); setDeprecating(true) } }),
    )
  }
  return h('div', null,
    // The heading arrives with the data, so an in-flight read leaves no titled empty block.
    h('h4', null, 'What the case does not cover'),
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setEditing(true) }, 'Edit case'),
      // A CASE GOES IN TWO STEPS: the library refuses to remove a live case, so the first
      // step deprecates it with a reason and the removal only appears after that.
      deprecated !== true
        ? h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy, onClick: () => setDeprecating(true) }, 'Delete case')
        : h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy, onClick: () => confirmRemove() }, caseBusy ? 'Removing…' : 'Remove case'),
    ),
    deprecating === true
      ? h('div', { className: 'ps-confirm', role: 'group', 'aria-label': 'Confirm case deletion' },
          h('p', { className: 'ps-meta' }, 'Step 1: the case is marked deprecated with a reason. Removal is step 2.'),
          h('input', { type: 'text', value: deprecateReason, placeholder: 'reason', 'aria-label': 'Why the case is deleted', onChange: (event) => setDeprecateReason(event.target.value) }),
          h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy || deprecateReason.trim() === '', onClick: () => runDeprecate() }, caseBusy ? 'Marking…' : 'Mark deprecated'),
          h('button', { type: 'button', className: 'ps-btn small', onClick: () => setDeprecating(false) }, 'Cancel'),
        )
      : null,
    caseNotice === null ? null : h('p', { className: 'ps-meta', role: 'status' }, caseNotice),
    h('dl', { className: 'ps-defs' },
    h('dt', null, 'Case'), h('dd', null, h('code', null, caseId)),
    trigger === '' ? null : h('dt', null, 'Trigger'),
    trigger === '' ? null : h('dd', null, trigger),
    failsWhen === '' ? null : h('dt', null, 'Not covered'),
    failsWhen === '' ? null : h('dd', null, failsWhen),
    oracle === '' ? null : h('dt', null, 'Oracle'),
    oracle === '' ? null : h('dd', null, oracle),
    ),
  )
}

/** The coverage projection's evidence for one requirement: state, why, last run, run state, fingerprint. */
export function RequirementEvidence({ coverage, row }) {
  const result = requirementCoverageOf(coverage, row)
  if (result.measured !== true) return h('p', { className: 'ps-meta', role: 'status' }, result.message)
  return h('ul', { className: 'ps-evidence-list' }, result.rows.map((entry, at) => {
    const state = String(entry.state ?? 'unknown')
    const rawReason = String(entry.reason ?? '').trim()
    const reason = coverageReasonOf(entry)
    const run = String(entry.run ?? '')
    const fingerprint = String(entry.fingerprint ?? '')
    const caseId = String(entry.case ?? '')
    // THE MATERIAL BESIDE THE VERDICT (PV-AC-5): the accepted run's output file can be gone
    // while the run itself stays accepted. The card names the missing file; the verdict is
    // read from `state`/`runState` and is not rewritten by availability.
    const materialMissing = Array.isArray(entry.materialMissing) ? entry.materialMissing.map((path) => String(path)).filter((path) => path !== '') : []
    // The projection carries the run id and its state, not its finish time or exit code; the
    // record's trace carries those for the same run id, so the card can name them without
    // reading a case file or building a second coverage rule.
    const runEvidence = evidenceEntryOfRun(row?.record, row?.id, run)
    // THE BUILD OF THIS ROW'S RUN, not of some other run of the same requirement: the row
    // names a run id, and the build belongs to that id. The record's newest entry is a
    // different fact and is not substituted for it.
    const evidenceBuild = runEvidence?.build === undefined || runEvidence?.build === null
      ? null
      : { ...runEvidence.build, runId: run }
    const exit = runEvidence?.exitCode === undefined || runEvidence?.exitCode === null
      ? 'not recorded'
      : String(runEvidence.exitCode) + (Number(runEvidence.exitCode) === 0 ? ' — accepted run' : ' — measured refusal')
    const defs = []
    if (reason !== '') defs.push(h('dt', { key: 'why' }, 'Reason'), h('dd', { key: 'why-value', title: rawReason }, reason))
    defs.push(
      h('dt', { key: 'run' }, 'Last run'),
      h('dd', { key: 'run-value' }, run === '' ? 'not recorded' : h('code', null, run)),
      h('dt', { key: 'run-state' }, 'Run state'),
      h('dd', { key: 'run-state-value', title: String(entry.runState ?? '') }, COVERAGE_RUN_STATE_RU[String(entry.runState ?? '')] ?? String(entry.runState ?? 'not recorded')),
      runEvidence === null ? null : h('dt', { key: 'finished' }, 'Completed'),
      runEvidence === null ? null : h('dd', { key: 'finished-value' }, dateTimeRu(runEvidence.finishedAt)),
      runEvidence === null ? null : h('dt', { key: 'exit' }, 'Exit code'),
      runEvidence === null ? null : h('dd', { key: 'exit-value' }, exit),
      // THE BUILD OF THE RECORDED RUN SITS WITH THE VERDICT, not inside the folded block: the
      // owner reads "which build", and the fingerprint is a different fact — a hash of the
      // checked files, never a build name. Neither is derived from the other.
      h('dt', { key: 'build' }, 'Build'),
      h('dd', { key: 'build-value', title: evidenceBuild === null ? 'The last run recorded no build' : 'The recorded run of ' + String(evidenceBuild.runId ?? 'not recorded') }, evidenceBuild === null
        ? 'not recorded'
        : String(evidenceBuild.kind ?? 'unknown') + ', ' + (evidenceBuild.hash === undefined || evidenceBuild.hash === null ? 'not recorded' : shortValue(String(evidenceBuild.hash)))),
      h('dt', { key: 'fingerprint' }, 'Fingerprint'),
      h('dd', { key: 'fingerprint-value' }, fingerprint === '' || fingerprint === 'unknown' ? 'unknown — the projection recorded no build fingerprint' : shortHash(fingerprint)),
    )
    return h('li', { key: String(entry.case ?? '') + '|' + at },
      h('p', { className: 'ps-evidence-state' }, h('b', { title: state }, COVERAGE_STATE_RU[state] ?? state), caseId === '' ? null : h('span', { className: 'ps-meta' }, ' · case ' + caseId)),
      String(entry.material ?? '') === 'missing'
        ? h('p', { className: 'ps-meta ps-material-missing', role: 'status' }, 'material unavailable' + (materialMissing.length === 0 ? '' : ' — ' + materialMissing.join(', ')))
        : null,
      h('dl', { className: 'ps-defs' }, defs),
    )
  }))
}

/* THE OWNER'S FORMS (MC-1..MC-3), drawn IN THE PAGE: a section above the list, never a
   dialog. Nothing here covers the rows; the list keeps its height and place. */
export function RequirementForm({ mode, initiatives, busy, notice, onCancel, onSubmit, onIntake }) {
  const [draft, setDraft] = useState({ initiative: (initiatives ?? [])[0] ?? '', id: '', text: '', criteria: '', document: '', section: '', quote: '', title: '' })
  const set = (key) => (event) => setDraft({ ...draft, [key]: event.target.value })
  const text = String(draft.text ?? '').trim()
  return h('section', { className: 'ps-sec ps-form', 'aria-label': mode === 'initiative' ? 'New initiative' : 'New requirement' },
    h('h3', null, mode === 'initiative' ? 'New initiative' : 'New requirement'),
    mode === 'initiative'
      ? h('label', { className: 'ps-field' }, h('span', null, 'Initiative'), h('input', { type: 'text', value: draft.initiative, placeholder: 'lowercase-name', onChange: set('initiative') }))
      : h('label', { className: 'ps-field' }, h('span', null, 'Initiative'), h('select', { value: draft.initiative, onChange: set('initiative') }, (initiatives ?? []).map((id) => h('option', { key: id, value: id }, id)))),
    h('label', { className: 'ps-field' }, h('span', null, 'Id'), h('input', { type: 'text', value: draft.id, placeholder: 'R-3', onChange: set('id') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Text'), h('textarea', { rows: 3, value: draft.text, onChange: set('text') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Criteria, one per line'), h('textarea', { rows: 3, value: draft.criteria, onChange: set('criteria') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Basis document'), h('input', { type: 'text', value: draft.document, placeholder: 'docs/OWNER-BRIEF.md', onChange: set('document') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Section'), h('input', { type: 'text', value: draft.section, placeholder: 'the section it came from', onChange: set('section') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Quote'), h('input', { type: 'text', value: draft.quote, placeholder: 'the words it came from', onChange: set('quote') })),
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || text === '', onClick: () => onSubmit(draft) }, busy ? 'Creating…' : 'Create'),
      h('button', { type: 'button', className: 'ps-btn', onClick: onCancel }, 'Cancel'),
      // THE OWNER'S OWN WORDS: a way into the same one add action, not a second button on the page.
      mode === 'initiative' || typeof onIntake !== 'function' ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: onIntake }, 'From your words'),
    ),
    notice === null || notice === undefined ? null : h('p', { className: 'ps-meta', role: 'status' }, notice),
  )
}

/* A CASE IS MANAGED WHERE IT IS SHOWN: the card that draws the limit also edits and
   removes it, through the case library's own update/remove ops. */
export function CaseForm({ caseId, record, busy, notice, onCancel, onSubmit, onDelete }) {
  const [draft, setDraft] = useState({
    title: String(record?.title ?? caseId ?? ''),
    steps: Array.isArray(record?.steps) ? record.steps.join('\n') : '',
    expected: String(record?.expected ?? ''),
    command: String(record?.runCommand ?? record?.testPath ?? ''),
    quote: '',
  })
  const [confirm, setConfirm] = useState(false)
  const set = (key) => (event) => setDraft({ ...draft, [key]: event.target.value })
  return h('section', { className: 'ps-sec ps-form', 'aria-label': 'Case ' + caseId },
    h('h4', null, 'Case ' + caseId),
    h('label', { className: 'ps-field' }, h('span', null, 'Title'), h('input', { type: 'text', value: draft.title, onChange: set('title') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Steps, one per line'), h('textarea', { rows: 3, value: draft.steps, onChange: set('steps') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Expected outcome'), h('textarea', { rows: 2, value: draft.expected, onChange: set('expected') })),
    h('label', { className: 'ps-field' }, h('span', null, 'Command'), h('input', { type: 'text', value: draft.command, placeholder: 'node check.mjs', onChange: set('command') })),
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || String(draft.title).trim() === '' || String(draft.expected).trim() === '', onClick: () => onSubmit(draft) }, busy ? 'Saving…' : 'Save case'),
      // ONE DELETE PATH, REACHED FROM BOTH PLACES: the button here hands over to the block's
      // confirmation, which asks for the reason and walks deprecate -> remove with revisions.
      typeof onDelete === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onDelete }, 'Delete case') : null,
      h('button', { type: 'button', className: 'ps-btn', onClick: onCancel }, 'Cancel'),
    ),
    notice === null || notice === undefined ? null : h('p', { className: 'ps-meta', role: 'status' }, notice),
  )
}

export function RequirementCard({ row, coverage, busy, notice, remote, sessionId, onClose, onSave, onIntake, onStartWork, onOpenRequirement, onFilter, onRetire, onAcceptRun, onCloseByDecision }) {
  const rootRef = useRef(null)
  const textRef = useRef(null)
  const [draft, setDraft] = useState({
    text: row.text,
    tier: row.tier,
    criteria: row.criteria.map((criterion) => ({ id: String(criterion.id), text: String(criterion.text ?? '') })),
    reason: row.deferral?.reason ?? '',
    expires: row.deferral?.expiresAt ? String(row.deferral.expiresAt).slice(0, 10) : '',
    quote: row.deferral?.ownerQuote ?? row.ownerQuote ?? '',
    replacement: '',
  })
  const [localNotice, setLocalNotice] = useState(null)
  const [warning, setWarning] = useState(null)
  const [workOpen, setWorkOpen] = useState(false)
  const [workTitle, setWorkTitle] = useState(String(row.title ?? row.id ?? ''))
  const [workRole, setWorkRole] = useState('ORCHESTRATOR')
  const [workBusy, setWorkBusy] = useState(false)
  const [workNotice, setWorkNotice] = useState(null)
  const [draftBusy, setDraftBusy] = useState(false)
  // MANUAL CONTROL (MC-4): the runs the owner can accept, and the words that close the
  // requirement. Both are local to the card, so no overlay and no other row is touched.
  const [acceptBusy, setAcceptBusy] = useState(null)
  const [acceptNotice, setAcceptNotice] = useState(null)
  const [decisionReason, setDecisionReason] = useState('')
  const [decisionStatus, setDecisionStatus] = useState('deferred')
  const [decisionUntil, setDecisionUntil] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteReason, setDeleteReason] = useState('')
  const [retireBusy, setRetireBusy] = useState(false)
  const runs = Array.isArray(row.record?.trace)
    ? row.record.trace.filter((entry) => String(entry?.requirementId ?? '') === String(row.id))
        .flatMap((entry) => (Array.isArray(entry.tasks) ? entry.tasks : []).flatMap((task) => (Array.isArray(task?.evidence) ? task.evidence.map((evidence) => ({ ...evidence, taskId: task?.taskId })) : [])))
        .filter((entry) => entry !== null && typeof entry === 'object')
        .sort((left, right) => String(right.finishedAt ?? '').localeCompare(String(left.finishedAt ?? '')))
        .slice(0, 5)
    : []
  const submitWork = async (event) => {
    event.preventDefault()
    if (typeof onStartWork !== 'function' || workBusy) return
    setWorkBusy(true)
    setWorkNotice(null)
    const result = await onStartWork(row, { title: workTitle, role: workRole })
    setWorkBusy(false)
    if (result.ok === true) {
      setWorkOpen(false)
      setWorkNotice({ tone: 'ok', text: 'Task ' + String(result.payload?.task?.id ?? '') + ' created.' })
    } else {
      setWorkNotice({ tone: 'bad', code: result.code, text: result.message })
    }
  }
  // THE OWNER'S CONFIRMATION IS AN OWNER-AUTHORED EDIT (ARCH-AUTH-2). The panel is the human
  // origin, so the quote the owner confirms becomes his basis and the service mints it; a draft
  // whose basis is already checkable only loses the flag. The write is the same /analysis upsert
  // the owner's other edits use, and a refusal leaves the chip on and shows the service's own
  // sentence in place - nothing is cleared before the record says so.
  const confirmDraft = async () => {
    if (typeof onSave !== 'function' || draftBusy || busy) return
    setDraftBusy(true)
    const basis = row.raw?.source !== null && typeof row.raw?.source === 'object' ? row.raw.source : {}
    const checkable = ['owner', 'document', 'message'].includes(String(basis.kind ?? ''))
    const changes = checkable
      ? { draft: false }
      : { draft: false, source: { kind: 'owner', quote: String(basis.quote ?? '') } }
    await onSave(row, changes)
    setDraftBusy(false)
  }
  // The editor is in the list, not in a modal: a long text grows with its content but
  // scrolls inside its own box after 320 px, so the footer never leaves the viewport.
  useEffect(() => {
    const element = textRef.current
    if (element === null) return
    element.style.height = 'auto'
    element.style.height = Math.min(element.scrollHeight, 320) + 'px'
  }, [draft.text])
  const change = (next) => {
    setDraft(next)
    setWarning(null)
  }
  const submit = (edit) => {
    const changes = requirementEditChanges(row, edit)
    if (changes.ok !== true) {
      setLocalNotice({ tone: 'bad', code: changes.code, text: changes.message })
      return
    }
    setLocalNotice(null)
    return onSave(row, changes.changes)
  }
  const criteriaTexts = () => draft.criteria.map((criterion) => criterion.text.trim()).filter((text) => text !== '')
  const criteriaChanged = () => {
    const before = row.criteria.map((criterion) => String(criterion.text ?? ''))
    const after = criteriaTexts()
    return before.length !== after.length || before.some((text, at) => text !== after[at])
  }
  const saveAll = () => {
    const edit = { kind: 'combined', text: draft.text, tier: draft.tier }
    if (criteriaChanged()) edit.criteria = criteriaTexts()
    const changes = requirementEditChanges(row, edit)
    if (changes.ok !== true) {
      setLocalNotice({ tone: 'bad', code: changes.code, text: changes.message })
      return
    }
    if (changes.warning !== undefined && changes.warning !== null && warning === null) {
      // The owner sees the consequence before the write: the next click saves.
      setWarning(changes.warning)
      return
    }
    setLocalNotice(null)
    return onSave(row, changes.changes)
  }
  const covered = new Set(row.covered)
  const evidence = row.evidence
  const closed = row.status === 'withdrawn' || row.status === 'superseded'
  const coveredOf = (criterion) => covered.has(criterion.id) && row.criteria.some((entry) => entry.id === criterion.id && entry.text === criterion.text)
  // THE ROW WITH THE RUN, NOT THE FIRST ROW THAT NAMES A CASE: a requirement can carry several
  // coverage rows (one per case), and the limit belongs to the case whose run is drawn.
  const coverageResult = requirementCoverageOf(coverage, row)
  const coverageRows = coverageResult.measured === true ? coverageResult.rows : []
  const acceptedCoverageRow = coverageRows.find((entry) => String(entry.run ?? '') !== '' && String(entry.runState ?? '') === 'passed')
    ?? coverageRows.find((entry) => String(entry.run ?? '') !== '')
    ?? coverageRows.find((entry) => String(entry.case ?? '') !== '')
    ?? null
  const coverageCaseId = acceptedCoverageRow === null ? '' : String(acceptedCoverageRow.case ?? '')
  // WHY UNVERIFIED WITH AN ACCEPTED RUN BESIDE IT, IN THE RUN'S OWN WORDS: the run covers a set
  // of criteria (`coveredCriterionIds`) and the requirement has criteria outside it. A partial
  // run is legitimate proof of what it measured; the card says which criteria it does not
  // cover. It does NOT claim the criteria changed: the projection carries no hash of the
  // criteria the run was measured against, so that sentence would be invented.
  // NO COVERAGE, NO VERDICT. When the coverage projection is unreadable or has no row for
  // this requirement, there is no set of covered criteria to compare against, and an empty
  // set would name every criterion "not covered" - a claim the data never made. The card
  // already says "Not measured - the coverage projection..." there; the reason stays silent.
  const acceptedRun = coverageResult.measured === true && evidence !== null && evidence !== undefined && Number(evidence.exitCode) === 0
  const runCovered = new Set(acceptedCoverageRow === null || !Array.isArray(acceptedCoverageRow.coveredCriterionIds) ? [] : acceptedCoverageRow.coveredCriterionIds.map(String))
  const notCoveredByRun = acceptedRun ? row.criteria.filter((criterion) => !runCovered.has(String(criterion.id))).map((criterion) => criterion.id) : []
  const staleProofReason = (row.status === 'unverified' || row.status === 'violated') && acceptedRun && notCoveredByRun.length > 0
    ? 'Unverified although this run passed: the run does not cover ' + notCoveredByRun.join(', ') + '. It proves the criteria it measured; the rest wait for their own run.'
    : null
  return h('div', {
    ref: rootRef,
    className: 'ps-reqeditor',
    id: 'ps-reqeditor-' + row.key,
    role: 'region',
    'aria-label': 'Requirement ' + row.id,
    onKeyDown: (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    },
  },
  h('div', { className: 'ps-reqeditor-head' },
    h('p', { className: 'ps-kicker' }, 'Requirement · ' + row.initiative),
    h('h2', null, row.id),
    h('button', { type: 'button', className: 'ps-btn small', onClick: () => onClose(), title: 'Close without saving (Esc)' }, 'Collapse'),
  ),
  h('div', { className: 'ps-reqeditor-meta' },
    h('span', { className: 'ps-status ' + requirementTone(row.status) }, requirementStatusRu(row.status)),
    h('span', { className: 'ps-tier ' + row.tier }, requirementTierRu(row.tier)),
    row.draft ? h('span', { className: 'ps-draftchip' }, 'draft') : null,
    row.debt ? h('span', { className: 'ps-debtchip' }, 'In debt') : null,
    row.draft && typeof onSave === 'function'
      ? h('button', { type: 'button', className: 'ps-btn small', disabled: draftBusy || busy, onClick: confirmDraft }, draftBusy ? 'Confirming…' : 'Confirm the draft')
      : null,
    row.reqId === null ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(row.reqId), title: 'Filter the other modes by this mirror' }, 'Filter by ' + row.reqId),
    row.replacedBy === '' ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenRequirement(row.replacedBy), title: 'Open the replacement requirement' }, 'Replaced by ' + row.replacedBy),
  ),
  localNotice !== null ? h(Alert, { code: localNotice.code ?? undefined }, localNotice.text) : null,
  notice !== null && notice !== undefined ? h(Alert, { code: notice.code ?? undefined }, notice.message ?? notice.text) : null,

  // THE BASIS, WHERE THE OWNER CAN READ IT WITHOUT THE CHAT: the document and the section the
  // record quotes, the author and the owner's own words. The old card kept only by/quote, so
  // "source: owner" pointed at nothing he could open.
  h('section', { className: 'ps-sec' },
    h('h3', null, 'Basis'),
    row.source.document === null || row.source.document === undefined
      ? h('p', { className: 'ps-meta' }, 'The record names no document: only the author is stored (' + row.source.by + ').')
      : h('dl', { className: 'ps-defs ps-basis' },
          h('dt', null, 'Document'), h('dd', null, h('code', null, row.source.document.path === '' ? 'not recorded' : row.source.document.path)),
          h('dt', null, 'Section'), h('dd', null, row.source.document.section === '' ? 'not recorded' : row.source.document.section),
          h('dt', null, 'Stated by'), h('dd', null, row.source.by === 'owner' ? 'the owner' : row.source.by),
        ),
    row.source.quote === '' ? null : h('blockquote', { className: 'ps-quote' }, '«' + row.source.quote + '»'),
  ),

  h('section', { className: 'ps-sec' },
    h('label', { className: 'ps-field' }, h('span', null, 'Requirement text'),
      h('textarea', {
        ref: textRef,
        className: 'ps-autogrow',
        rows: 3,
        value: draft.text,
        onChange: (event) => change({ ...draft, text: event.target.value }),
      })),
    row.capability === '' ? null : h('p', { className: 'ps-meta' }, 'Why: ' + row.capability),
  ),

  h('section', { className: 'ps-sec ps-reqeditor-two' },
    h('label', { className: 'ps-field' }, h('span', null, 'Weight'),
      h('select', { value: draft.tier, onChange: (event) => change({ ...draft, tier: event.target.value }) },
        h('option', { value: 'must' }, 'must'),
        h('option', { value: 'normal' }, 'normal'),
        h('option', { value: 'backlog' }, 'backlog'))),
    h('p', { className: 'ps-meta' }, 'Text and weight are saved with the criteria. Only the owner may defer a must requirement.'),
  ),

  h('section', { className: 'ps-sec' },
    h('h3', null, 'Criteria (' + row.criteria.length + ')'),
    draft.criteria.length === 0
      ? h('p', { className: 'ps-meta' }, 'No criteria. The analysis record refuses to close a requirement without them.')
      : h('ul', { className: 'ps-criteria-edit' }, draft.criteria.map((criterion, at) => h('li', { key: criterion.id + '|' + at, className: 'ps-criterion-edit' },
          h('code', { className: 'ps-cid' }, criterion.id === '' ? 'new' : criterion.id),
          h('span', { className: coveredOf(criterion) ? 'ps-cover yes' : 'ps-cover no' }, coveredOf(criterion) ? 'covered' : 'not covered'),
          h('input', {
            type: 'text',
            value: criterion.text,
            'aria-label': 'Criterion text ' + (criterion.id === '' ? 'new' : criterion.id),
            onChange: (event) => {
              const next = draft.criteria.slice()
              next[at] = { ...next[at], text: event.target.value }
              change({ ...draft, criteria: next })
            },
          }),
          h('button', {
            type: 'button',
            className: 'ps-btn small ps-criterion-remove',
            disabled: draft.criteria.length <= 1,
            title: 'Remove criterion',
            'aria-label': 'Remove criterion ' + (criterion.id === '' ? 'new' : criterion.id),
            onClick: () => change({ ...draft, criteria: draft.criteria.filter((entry, index) => index !== at) }),
          }, 'Remove'),
        ))),
    h('button', {
      type: 'button',
      className: 'ps-btn small',
      onClick: () => change({ ...draft, criteria: [...draft.criteria, { id: '', text: '' }] }),
    }, 'Add criterion'),
  ),

  h('section', { className: 'ps-sec' },
    h('h3', null, 'Evidence'),
    h('h4', null, 'Now'),
    // A PROVEN RUN OF OLD CRITERIA IS NOT PROOF OF THE CURRENT ONES. When the record still
    // carries an accepted run but the requirement is unverified, the card says which criteria
    // moved after that run; the run stands for the wording it measured.
    staleProofReason === null ? null : h('p', { className: 'ps-meta ps-whyunverified', role: 'status' }, staleProofReason),
    h(RequirementEvidence, { coverage, row, remote, sessionId }),
    coverageCaseId === '' ? null : h('div', { className: 'ps-caselimit' },
      h(CaseLimit, { remote, sessionId, caseId: coverageCaseId }),
    ),
    h('details', { className: 'ps-fold' },
      h('summary', null, 'Recorded evidence'),
      evidence === null
        ? h('p', { className: 'ps-meta' }, 'No run is recorded: an accepted case run covering every criterion provides it.')
        : h('dl', { className: 'ps-defs' },
            h('dt', null, 'Run'), h('dd', null, h('code', null, String(evidence.runId ?? 'not recorded'))),
            h('dt', null, 'Build'), h('dd', null, String(evidence.build?.kind ?? 'not recorded') + ', ' + (evidence.build?.hash ? shortValue(evidence.build.hash) : 'not recorded')),
            h('dt', null, 'Completed'), h('dd', null, dateTimeRu(evidence.finishedAt)),
            h('dt', null, 'Exit code'), h('dd', null, String(evidence.exitCode ?? 'not recorded') + (Number(evidence.exitCode) === 0 ? ' — accepted run' : ' — measured refusal')),
            h('dt', null, 'Case'), h('dd', null, evidence.caseId === undefined ? 'not recorded' : h('code', null, String(evidence.caseId))),
            h('dt', null, 'Covered'), h('dd', null, Array.isArray(evidence.coveredCriterionIds) && evidence.coveredCriterionIds.length > 0 ? evidence.coveredCriterionIds.map(String).join(', ') : 'no criteria'),
          ),
      row.deferral === null || row.deferral === undefined ? null : h('dl', { className: 'ps-defs' },
        h('dt', null, 'Deferral'), h('dd', null, (row.deferral.reason === '' ? 'reason not recorded' : row.deferral.reason) + ' · ' + dateRu(row.deferral.expiresAt) + (deferralOverdue(row) ? ' — the date has passed' : '')),
      ),
    ),
  ),

  /* ACCEPT (MC-4). The runs this requirement already has, each with its case and verdict,
     an Accept button per accepted run, a reason field that closes the requirement by a
     decision, and Delete with its own confirmation. Nothing here covers the panel: every
     control disables only itself, and the rows above keep their place. */
  h('section', { className: 'ps-sec ps-accept' },
    h('h3', null, 'Accept'),
    runs.length === 0
      ? h('p', { className: 'ps-meta' }, 'No run is recorded for this requirement. A case run supplies the proof; until then the requirement can only be closed by a decision.')
      : h('ul', { className: 'ps-runs' }, runs.map((entry, at) => {
          const runId = String(entry.runId ?? '')
          const accepted = Number(entry.exitCode) === 0
          return h('li', { key: runId === '' ? 'run-' + String(at) : runId },
            h('div', { className: 'ps-runhead' },
              h('code', null, runId === '' ? 'run not recorded' : runId),
              h('span', { className: 'ps-meta' }, ' · case ' + String(entry.caseId ?? 'not recorded') + ' · ' + (accepted ? 'accepted run' : 'measured refusal') + ' · ' + dateTimeRu(entry.finishedAt)),
            ),
            Array.isArray(entry.coveredCriterionIds) && entry.coveredCriterionIds.length > 0
              ? h('p', { className: 'ps-meta' }, 'Covers ' + entry.coveredCriterionIds.map(String).join(', '))
              : null,
            h('button', {
              type: 'button',
              className: 'ps-btn small',
              disabled: accepted !== true || runId === '' || acceptBusy !== null || typeof onAcceptRun !== 'function',
              title: accepted ? 'Take this run as the proof of the requirement' : 'A refusal is not proof',
              onClick: () => {
                if (typeof onAcceptRun !== 'function') return
                setAcceptBusy(runId)
                setAcceptNotice(null)
                Promise.resolve(onAcceptRun(row, entry)).then((result) => {
                  setAcceptBusy(null)
                  setAcceptNotice(result?.ok === true ? { ok: true, text: 'Run ' + runId + ' accepted. The record is re-read.' } : { ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the run was not accepted') })
                }, (error) => { setAcceptBusy(null); setAcceptNotice({ ok: false, text: errorText(error) }) })
              },
            }, acceptBusy === runId ? 'Accepting…' : 'Accept run'),
          )
        })),
    /* CLOSE BY A DECISION (MC-4): the service's `decision` op, not an upsert. A deferral
       carries the date it lasts until; a rejection carries the reason alone. */
    h('div', { className: 'ps-acceptclose' },
      h('label', { className: 'ps-field' }, h('span', null, 'Close by decision'),
        h('select', { value: decisionStatus, onChange: (event) => setDecisionStatus(event.target.value) },
          h('option', { value: 'deferred' }, 'Defer'),
          h('option', { value: 'rejected' }, 'Reject'))),
      decisionStatus === 'deferred'
        ? h('label', { className: 'ps-field' }, h('span', null, 'Until'),
            h('input', { type: 'date', value: decisionUntil, onChange: (event) => setDecisionUntil(event.target.value) }))
        : null,
      h('label', { className: 'ps-field' }, h('span', null, 'Reason'),
        h('input', {
          type: 'text',
          value: decisionReason,
          placeholder: 'why the requirement is closed',
          onChange: (event) => setDecisionReason(event.target.value),
        })),
      h('button', {
        type: 'button',
        className: 'ps-btn small',
        disabled: decisionReason.trim() === '' || acceptBusy !== null || typeof onCloseByDecision !== 'function' || (decisionStatus === 'deferred' && decisionUntil === ''),
        title: decisionStatus === 'deferred' ? 'Defer the requirement until that date, with this reason' : 'Reject the requirement with this reason',
        onClick: () => {
          if (typeof onCloseByDecision !== 'function') return
          setAcceptBusy('close')
          setAcceptNotice(null)
          Promise.resolve(onCloseByDecision(row, { status: decisionStatus, reason: decisionReason, ownerQuote: decisionReason, expiresAt: decisionUntil })).then((result) => {
            setAcceptBusy(null)
            setAcceptNotice(result?.ok === true ? { ok: true, text: 'Decision recorded (' + decisionStatus + '). The record is re-read.' } : { ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the decision was not recorded') })
          }, (error) => { setAcceptBusy(null); setAcceptNotice({ ok: false, text: errorText(error) }) })
        },
      }, acceptBusy === 'close' ? 'Sending…' : (decisionStatus === 'deferred' ? 'Defer' : 'Reject')),
    ),
    acceptNotice === null ? null : h('p', { className: 'ps-meta ps-acceptnotice', role: 'status' }, acceptNotice.text),
  ),
  h('section', { className: 'ps-sec ps-delete' },
    h('h3', null, 'Delete'),
    deleteOpen !== true
      ? h('button', { type: 'button', className: 'ps-btn small', disabled: typeof onRetire !== 'function', onClick: () => setDeleteOpen(true) }, 'Delete requirement')
      : h('div', { className: 'ps-confirm', role: 'group', 'aria-label': 'Confirm deletion' },
          h('p', { className: 'ps-meta' }, 'The record keeps this requirement as withdrawn and the plan stops counting it. Say why.'),
          h('input', { type: 'text', value: deleteReason, placeholder: 'reason', 'aria-label': 'Why the requirement is deleted', onChange: (event) => setDeleteReason(event.target.value) }),
          h('button', {
            type: 'button',
            className: 'ps-btn small',
            disabled: deleteReason.trim() === '' || retireBusy,
            onClick: () => {
              if (typeof onRetire !== 'function') return
              setRetireBusy(true)
              Promise.resolve(onRetire(row, deleteReason)).then((result) => {
                setRetireBusy(false)
                if (result?.ok === true) { setDeleteOpen(false); setDeleteReason('') }
                else setAcceptNotice({ ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the requirement was not deleted') })
              }, (error) => { setRetireBusy(false); setAcceptNotice({ ok: false, text: errorText(error) }) })
            },
          }, retireBusy ? 'Deleting…' : 'Delete'),
          h('button', { type: 'button', className: 'ps-btn small', onClick: () => { setDeleteOpen(false); setDeleteReason('') } }, 'Cancel'),
        ),
  ),
  h('section', { className: 'ps-sec' },
    h('h3', null, 'What the owner needs'),
    h('p', { className: 'ps-ownbox' }, requirementOwnerNeed(row)),
  ),

  h('details', { className: 'ps-history' },
    h('summary', null, 'Record history'),
    Array.isArray(row.record?.history) && row.record.history.length > 0
      ? h('ol', { className: 'ps-history-list' }, row.record.history.slice(-10).reverse().map((entry, at) => h('li', { key: String(entry.revision ?? at) + '|' + at },
          h('code', null, 'rev ' + String(entry.revision ?? '—')),
          h('span', { className: 'ps-meta' }, ' · ' + dateTimeRu(entry.at) + ' · ' + (String(entry.editedBy) === 'agent' ? 'agent' : String(entry.editedBy) === 'human' ? 'human' : String(entry.editedBy ?? '')) + ' · ' + String(entry.action ?? '')),
          String(entry.summary ?? '') === '' ? null : h('p', null, String(entry.summary)),
        )))
      : h('p', { className: 'ps-meta' }, 'The record has no history yet.'),
  ),

  typeof onStartWork === 'function' ? h('details', { className: 'ps-startwork' },
    h('summary', null, 'Start work'),
    row.reqId === null
      ? h('p', { className: 'ps-meta' }, 'The requirement has no REQ mirror, so a task cannot link to it.')
      : h('form', { onSubmit: submitWork },
          h('label', { className: 'ps-field' }, h('span', null, 'Task title'), h('input', { type: 'text', value: workTitle, onChange: (event) => setWorkTitle(event.target.value) })),
          h('label', { className: 'ps-field' }, h('span', null, 'Role'), h('select', { value: workRole, onChange: (event) => setWorkRole(event.target.value) },
            ['ORCHESTRATOR', 'BACKEND', 'UX/UI', 'TESTER', 'REVIEWER', 'RESEARCH', 'DEVOPS'].map((role) => h('option', { key: role, value: role }, role)))),
          h('p', { className: 'ps-meta' }, 'The task is created open, linked to ' + row.reqId + ' and record revision ' + String(row.initiative) + '@' + String(row.record?.rev ?? '—') + '.'),
          h('div', { className: 'ps-rowbtns' }, h('button', { type: 'submit', className: 'ps-btn primary', disabled: workBusy || workTitle.trim() === '' }, workBusy ? 'Creating…' : 'Create task')),
        ),
    workNotice === null ? null : h(Alert, { code: workNotice.code ?? undefined }, workNotice.text),
  ) : null,

  h('details', { className: 'ps-decision' },
    h('summary', null, 'Decision'),
    h('p', { className: 'ps-meta' }, 'Deferral, withdrawal and replacement are separate decisions: they write the requirement status, not its text, weight or criteria.'),
    closed ? h('p', { className: 'ps-meta' }, 'The requirement is already withdrawn or replaced.') : h('div', null,
      h('details', { className: 'ps-editblock' },
        h('summary', null, row.status === 'deferred' ? 'Change the deferral' : 'Defer'),
        h('div', { className: 'ps-fieldblock wide' },
          h('label', { className: 'ps-field' }, h('span', null, 'Reason'), h('textarea', { rows: 2, value: draft.reason, onChange: (event) => setDraft({ ...draft, reason: event.target.value }) })),
          h('label', { className: 'ps-field' }, h('span', null, 'Date (UTC)'), h('input', { type: 'date', value: draft.expires, onChange: (event) => setDraft({ ...draft, expires: event.target.value }) })),
          h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: draft.quote, onChange: (event) => setDraft({ ...draft, quote: event.target.value }) })),
          h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'defer', reason: draft.reason, expiresAt: draft.expires, quote: draft.quote }) }, 'Defer')),
      ),
      h('details', { className: 'ps-editblock' },
        h('summary', null, 'Withdraw or replace'),
        h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: draft.quote, onChange: (event) => setDraft({ ...draft, quote: event.target.value }) })),
        h('div', { className: 'ps-rowbtns' },
          h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'withdraw', quote: draft.quote }) }, 'Withdraw'),
          h('label', { className: 'ps-field' }, h('span', null, 'Replacement requirement id'), h('input', { value: draft.replacement, onChange: (event) => setDraft({ ...draft, replacement: event.target.value }) })),
          h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'supersede', replacement: draft.replacement, quote: draft.quote }) }, 'Replace')),
      ),
    ),
  ),

  warning === null ? null : h('p', { className: 'ps-warnline', role: 'status' }, warning),
  h('div', { className: 'ps-reqeditor-foot' },
    h('button', { type: 'button', className: 'ps-btn primary', disabled: busy, onClick: saveAll }, warning === null ? 'Save' : 'Save and reset the proof'),
    h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => onClose() }, 'Cancel'),
    h('span', { className: 'ps-meta' }, 'One save: text, weight and criteria go to the analysis record in a single write.'),
  ),
  )
}

/** The one-sentence meaning of the status, not a repeat of the word. */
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

