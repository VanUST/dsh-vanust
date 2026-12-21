import { h, useEffect, useRef, useState } from '../core.mjs'
import { dateLabel, dateTimeLabel, deferralOverdue, requirementOwnerNeed, requirementStatusLabel, requirementTierLabel, shortValue } from '../store/requirement-rows.mjs'
import { errorText } from '../store/projection.mjs'
import { requirementEditChanges } from '../store/commands.mjs'
import { CaseLimit, RequirementPath, RequirementEvidence, criterionImpact, requirementCoverageOf } from './coverage.mjs'
import { requirementTone } from '../requirements.mjs'
import { Alert } from '../components.mjs'

export function RequirementForm({ busy, notice, onSubmit }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const submit = event => {
    event.preventDefault()
    if (!busy) onSubmit({ text: name.trim(), description: description.trim() })
  }
  return h('form', { className: 'ps-form', 'aria-label': 'Add requirement', onSubmit: submit },
    h('label', { className: 'ps-field' }, 'Name', h('input', { autoFocus: true, required: true, value: name, onChange: event => setName(event.target.value) })),
    h('label', { className: 'ps-field' }, 'Description', h('textarea', { rows: 4, required: true, value: description, onChange: event => setDescription(event.target.value) })),
    notice && h('p', { role: 'alert' }, notice.message),
    h('button', { type: 'submit', className: 'ps-btn primary', disabled: busy || !name.trim() || !description.trim() }, busy ? 'Adding…' : 'Add requirement'),
  )
}

export { CaseForm } from './case-form.mjs'

function CaseLinks({ row, cases, requirements, remote, sessionId, onReload }) {
  const [caseId, setCaseId] = useState('')
  if (!cases?.counts) return h('p', { role: 'status' }, 'Case list unavailable. Refresh to try again.')
  const attached = cases.active.filter(entry => entry.reqId === row.id)
  return h('section', { className: 'ps-sec', 'aria-label': 'Linked cases' },
    h('p', null, 'Each case checks one requirement. Choose a case to review its current link before moving it.'),
    attached.length ? h('div', { className: 'ps-rowbtns' }, attached.map(entry =>
      h('button', { type: 'button', key: entry.id, className: 'ps-btn small', onClick: () => setCaseId(entry.id) }, entry.title))) : null,
    h('label', { className: 'ps-field' }, 'Choose case', h('select', { value: caseId, onChange: event => setCaseId(event.target.value) },
      h('option', { value: '' }, 'Choose a case'),
      cases.active.map(entry => h('option', { key: entry.id, value: entry.id }, entry.title || entry.id)))),
    caseId ? h(CaseLimit, { key: caseId, caseId, remote, sessionId, requirements, onReload, target: row.id }) : null)
}

/** Delete confirmation: an explicit reason and an explicit confirm; nothing is sent before the owner confirms. */
export function RequirementDelete({ row, onRetire, onCancel }) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteReason, setDeleteReason] = useState('')
  const [retireBusy, setRetireBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const inFlight = useRef(false)
  const linked = (Array.isArray(row?.record?.trace) ? row.record.trace : [])
    .filter((entry) => String(entry?.requirementId ?? '') === String(row?.id ?? ''))
    .flatMap((entry) => (Array.isArray(entry?.tasks) ? entry.tasks : []).map((task) => String(task?.taskId ?? task?.id ?? '')))
    .filter((id) => id !== '')
  const close = () => {
    if (retireBusy) return
    setDeleteOpen(false)
    setDeleteReason('')
    setNotice(null)
    if (typeof onCancel === 'function') onCancel()
  }
  const confirm = () => {
    if (inFlight.current || retireBusy || deleteReason.trim() === '' || typeof onRetire !== 'function') return
    inFlight.current = true
    setRetireBusy(true)
    setNotice(null)
    Promise.resolve(onRetire(row, deleteReason, true)).then((result) => {
      inFlight.current = false
      setRetireBusy(false)
      if (result?.ok === true) { setDeleteOpen(false); setDeleteReason(''); if (typeof onCancel === 'function') onCancel() }
      else setNotice({ tone: 'bad', text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the requirement was not deleted') })
    }, (error) => { inFlight.current = false; setRetireBusy(false); setNotice({ tone: 'bad', text: errorText(error) }) })
  }
  return h('section', { className: 'ps-sec ps-delete' },
    h('h3', null, 'Delete'),
    deleteOpen !== true
      ? h('button', { type: 'button', className: 'ps-btn small', disabled: typeof onRetire !== 'function', onClick: () => setDeleteOpen(true) }, 'Delete requirement')
      : h('div', { className: 'ps-confirm', role: 'group', 'aria-label': 'Confirm deletion' },
          h('p', { className: 'ps-meta' }, 'The plan will no longer count this requirement. Its history stays available. Give a reason.'),
          linked.length === 0
            ? h('p', { className: 'ps-meta' }, 'No linked task is recorded in the record trace.')
            : h('p', { className: 'ps-meta' }, 'Linked tasks: ' + linked.join(', ') + '. Their history stays; the plan stops counting this requirement.'),
          h('input', { type: 'text', value: deleteReason, placeholder: 'reason', 'aria-label': 'Reason for deletion', onChange: (event) => setDeleteReason(event.target.value) }),
          h('button', {
            type: 'button',
            className: 'ps-btn small',
            disabled: deleteReason.trim() === '' || retireBusy || typeof onRetire !== 'function',
            onClick: confirm,
          }, retireBusy ? 'Deleting…' : 'Delete'),
          h('button', { type: 'button', className: 'ps-btn small', disabled: retireBusy, onClick: close }, 'Cancel'),
          notice === null ? null : h('p', { className: 'ps-warnline', role: 'alert' }, notice.text),
        ),
  )
}

export function RequirementCard({ row, cases, requirements, coverage, busy, notice, remote, sessionId, onReload, onClose, onSave, onConfirmDraft, onStartWork, onOpenRequirement, onFilter, onOpenMode, onOpenDocument, onRetire, onAcceptRun, onCloseByDecision, initialSection }) {
  const [section, setSection] = useState(initialSection ?? 'Edit')
  useEffect(() => { if (typeof initialSection === 'string' && initialSection !== '') setSection(initialSection) }, [initialSection])
  const [showCase, setShowCase] = useState(false)
  const rootRef = useRef(null)
  const textRef = useRef(null)
  const [draft, setDraft] = useState({
    text: row.text,
    tier: row.tier,
    capability: row.capability ?? '',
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
  useEffect(() => { textRef.current?.focus() }, [])
  // The editor is in the list, not in a modal: a long text grows with its content but
  // scrolls inside its own box after 320 px, so the footer never leaves the viewport.
  useEffect(() => {
    const element = textRef.current
    if (element === null || section !== 'Edit') return
    element.style.height = 'auto'
    element.style.height = Math.min(element.scrollHeight, 320) + 'px'
  }, [draft.text, section])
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
    const edit = { kind: 'combined', text: draft.text, tier: draft.tier, capability: draft.capability }
    if (criteriaChanged()) edit.criteria = criteriaTexts()
    const changes = requirementEditChanges(row, edit)
    if (changes.ok !== true) {
      setLocalNotice({ tone: 'bad', code: changes.code, text: changes.message })
      return
    }
    if (changes.warning !== undefined && changes.warning !== null && warning === null) {
      // The owner sees the consequence before the write: the next click saves.
      setWarning(changes.warning + criterionImpact(coverage, row))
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
    h('p', { className: 'ps-kicker' }, 'Requirement'),
    h('h2', null, row.id),
    h('button', { type: 'button', className: 'ps-btn small', onClick: () => onClose(), title: 'Close without saving (Esc)' }, 'Collapse'),
  ),
  h('div', { className: 'ps-reqeditor-meta' },
    h('span', { className: 'ps-status ' + requirementTone(row.status) }, requirementStatusLabel(row.status)),
    h('span', { className: 'ps-tier ' + row.tier }, requirementTierLabel(row.tier)),
    row.draft ? h('span', { className: 'ps-draftchip' }, 'Draft') : null,
    row.debt ? h('span', { className: 'ps-debtchip' }, 'Debt') : null,
    row.draft && typeof onConfirmDraft === 'function'
      ? h('button', { type: 'button', className: 'ps-btn small', disabled: busy || draft.text !== row.text || draft.tier !== row.tier || draft.capability !== (row.capability ?? '') || criteriaChanged(), onClick: () => onConfirmDraft(row) }, 'Confirm draft')
      : null,
    row.reqId === null ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(row.reqId), title: 'Show linked tasks and checks' }, 'Filter by ' + row.reqId),
    row.replacedBy === '' ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenRequirement(row.replacedBy), title: 'Open the replacement requirement' }, 'Replaced by ' + row.replacedBy),
  ),
  localNotice !== null ? h(Alert, { code: localNotice.code ?? undefined }, localNotice.text) : null,
  notice !== null && notice !== undefined ? h(Alert, { code: notice.code ?? undefined }, notice.message ?? notice.text) : null,
  h('div', { className: 'ps-rowbtns ps-sections', role: 'group', 'aria-label': 'Requirement details' },
    ['Edit', 'Cases', 'Evidence', 'Runs', 'Trace', 'Change status'].map(label => h('button', {
      key: label, type: 'button', className: 'ps-btn small', 'aria-pressed': section === label,
      onClick: () => {
        if (label === 'Evidence') setShowCase(true)
        setSection(label)
      },
    }, label))),
  acceptNotice === null ? null : h('p', { className: 'ps-meta ps-acceptnotice', role: 'status' }, acceptNotice.text),
  section === 'Cases' ? h(CaseLinks, { row, cases, requirements, remote, sessionId, onReload }) : null,
  h('div', { hidden: section !== 'Edit' },
  h('section', { className: 'ps-sec' },
    h('label', { className: 'ps-field' }, h('span', null, 'Requirement text'),
      h('textarea', {
        ref: textRef,
        className: 'ps-autogrow',
        rows: 3,
        value: draft.text,
        onChange: (event) => change({ ...draft, text: event.target.value }),
      })),
  ),

  h('section', { className: 'ps-sec ps-reqeditor-two' },
    h('label', { className: 'ps-field' }, h('span', null, 'Priority'),
      h('select', { value: draft.tier, onChange: (event) => change({ ...draft, tier: event.target.value }) },
        h('option', { value: 'must' }, 'must'),
        h('option', { value: 'normal' }, 'normal'),
        h('option', { value: 'backlog' }, 'backlog'))),
    h('label', { className: 'ps-field' }, h('span', null, 'Capability'),
      h('textarea', { rows: 2, value: draft.capability, onChange: (event) => change({ ...draft, capability: event.target.value }) })),
  ),

  h('section', { className: 'ps-sec' },
    h('h3', null, 'Criteria (' + row.criteria.length + ')'),
    draft.criteria.length === 0
      ? h('p', { className: 'ps-meta' }, 'Add criteria before closing the requirement.')
      : h('ul', { className: 'ps-criteria-edit' }, draft.criteria.map((criterion, at) => h('li', { key: criterion.id + '|' + at, className: 'ps-criterion-edit' },
          h('code', { className: 'ps-cid' }, criterion.id === '' ? 'new' : criterion.id),
          h('span', { className: coveredOf(criterion) ? 'ps-cover yes' : 'ps-cover no' }, coveredOf(criterion) ? 'covered' : 'not covered'),
          h('input', {
            type: 'text',
            value: criterion.text,
            'aria-label': 'Criterion ' + (criterion.id === '' ? 'new' : criterion.id),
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
  warning === null ? null : h('p', { className: 'ps-warnline', role: 'status' }, warning),
  h('div', { className: 'ps-reqeditor-foot' },
    h('button', { type: 'button', className: 'ps-btn primary', disabled: busy, onClick: saveAll }, warning === null ? 'Save' : 'Save and clear evidence'),
    h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => onClose() }, 'Cancel'),
    h('span', { className: 'ps-meta' }, 'Text, priority, capability and criteria will be saved together.'),
  ),
  ),
  h('section', { className: 'ps-sec', hidden: section !== 'Evidence' },
    h('h3', null, 'Evidence'),
    h('h4', null, 'Current'),
    // A PROVEN RUN OF OLD CRITERIA IS NOT PROOF OF THE CURRENT ONES. When the record still
    // carries an accepted run but the requirement is unverified, the card says which criteria
    // moved after that run; the run stands for the wording it measured.
    staleProofReason === null ? null : h('p', { className: 'ps-meta ps-whyunverified', role: 'status' }, staleProofReason),
    h(RequirementEvidence, { coverage, row, remote, sessionId }),
    !showCase || coverageCaseId === '' ? null : h('div', { className: 'ps-caselimit' },
      h(CaseLimit, { key: coverageCaseId, requirements, remote, sessionId, caseId: coverageCaseId, onReload }),
    ),
    h('details', { className: 'ps-fold' },
      h('summary', null, 'Recorded evidence'),
      evidence === null
        ? h('p', { className: 'ps-meta' }, 'No run is recorded: an accepted case run covering every criterion provides it.')
        : h('dl', { className: 'ps-defs' },
            h('dt', null, 'Run'), h('dd', null, h('code', null, String(evidence.runId ?? 'not recorded'))),
            h('dt', null, 'Build'), h('dd', null, String(evidence.build?.kind ?? 'not recorded') + ', ' + (evidence.build?.hash ? shortValue(evidence.build.hash) : 'not recorded')),
            h('dt', null, 'Completed'), h('dd', null, dateTimeLabel(evidence.finishedAt)),
            h('dt', null, 'Exit code'), h('dd', null, String(evidence.exitCode ?? 'not recorded') + (Number(evidence.exitCode) === 0 ? ' — accepted run' : ' — measured refusal')),
            h('dt', null, 'Case'), h('dd', null, evidence.caseId === undefined ? 'not recorded' : h('code', null, String(evidence.caseId))),
            h('dt', null, 'Covered'), h('dd', null, Array.isArray(evidence.coveredCriterionIds) && evidence.coveredCriterionIds.length > 0 ? evidence.coveredCriterionIds.map(String).join(', ') : 'no criteria'),
          ),
      row.deferral === null || row.deferral === undefined ? null : h('dl', { className: 'ps-defs' },
        h('dt', null, 'Deferral'), h('dd', null, (row.deferral.reason === '' ? 'reason not recorded' : row.deferral.reason) + ' · ' + dateLabel(row.deferral.expiresAt) + (deferralOverdue(row) ? ' — the date has passed' : '')),
      ),
    ),
  ),
  h('section', { className: 'ps-sec ps-accept', hidden: section !== 'Runs' },
    h('h3', null, 'Accept'),
    runs.length === 0
      ? h('p', { className: 'ps-meta' }, 'No run is recorded for this requirement. A case run supplies the proof; until then the requirement can only be closed by a decision.')
      : h('ul', { className: 'ps-runs' }, runs.map((entry, at) => {
          const runId = String(entry.runId ?? '')
          const accepted = Number(entry.exitCode) === 0
          return h('li', { key: runId === '' ? 'run-' + String(at) : runId },
            h('div', { className: 'ps-runhead' },
              h('code', null, runId === '' ? 'run not recorded' : runId),
              h('span', { className: 'ps-meta' }, ' · case ' + String(entry.caseId ?? 'not recorded') + ' · ' + (accepted ? 'accepted run' : 'measured refusal') + ' · ' + dateTimeLabel(entry.finishedAt)),
            ),
            Array.isArray(entry.coveredCriterionIds) && entry.coveredCriterionIds.length > 0
              ? h('p', { className: 'ps-meta' }, 'Covers ' + entry.coveredCriterionIds.map(String).join(', '))
              : null,
            h('button', {
              type: 'button',
              className: 'ps-btn small',
              disabled: accepted !== true || runId === '' || acceptBusy !== null || typeof onAcceptRun !== 'function',
              title: accepted ? 'Accept run as evidence' : 'A refusal is not evidence',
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
  ),
  h('div', { hidden: section !== 'Trace' },
    h(RequirementPath, { row, onOpenMode, onOpenDocument }),
  h('section', { className: 'ps-sec' },
    h('h3', null, 'Basis'),
    row.source.document === null || row.source.document === undefined
      ? h('p', { className: 'ps-meta' }, 'No document. Author: (' + row.source.by + ').')
      : h('dl', { className: 'ps-defs ps-basis' },
          h('dt', null, 'Document'), h('dd', null, h('code', null, row.source.document.path === '' ? 'not recorded' : row.source.document.path)),
          h('dt', null, 'Section'), h('dd', null, row.source.document.section === '' ? 'not recorded' : row.source.document.section),
          h('dt', null, 'Author'), h('dd', null, row.source.by === 'owner' ? 'owner' : row.source.by),
        ),
    row.source.quote === '' ? null : h('blockquote', { className: 'ps-quote' }, '«' + row.source.quote + '»'),
  ),
  h('section', { className: 'ps-sec' },
    h('h3', null, 'Owner request'),
    h('p', { className: 'ps-ownbox' }, requirementOwnerNeed(row)),
  ),

  h('details', { className: 'ps-history' },
    h('summary', null, 'History'),
    Array.isArray(row.record?.history) && row.record.history.length > 0
      ? h('ol', { className: 'ps-history-list' }, row.record.history.slice(-10).reverse().map((entry, at) => h('li', { key: String(entry.revision ?? at) + '|' + at },
          h('code', null, 'rev ' + String(entry.revision ?? '—')),
          h('span', { className: 'ps-meta' }, ' · ' + dateTimeLabel(entry.at) + ' · ' + (String(entry.editedBy) === 'agent' ? 'agent' : String(entry.editedBy) === 'human' ? 'human' : String(entry.editedBy ?? '')) + ' · ' + String(entry.action ?? '')),
          String(entry.summary ?? '') === '' ? null : h('p', null, String(entry.summary)),
        )))
      : h('p', { className: 'ps-meta' }, 'No changes yet.'),
  ),
  ),
  h('div', { hidden: section !== 'Change status' },
    /* CLOSE BY A DECISION (MC-4): the service's `decision` op, not an upsert. A deferral
       carries the date it lasts until; a rejection carries the reason alone. */
    h('div', { className: 'ps-acceptclose' },
      h('label', { className: 'ps-field' }, h('span', null, 'Owner decision'),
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
        title: decisionStatus === 'deferred' ? 'Defer until this date' : 'Reject with reason',
        onClick: () => {
          if (typeof onCloseByDecision !== 'function') return
          setAcceptBusy('close')
          setAcceptNotice(null)
          Promise.resolve(onCloseByDecision(row, { status: decisionStatus, reason: decisionReason, ownerQuote: decisionReason, expiresAt: decisionUntil })).then((result) => {
            setAcceptBusy(null)
            setAcceptNotice(result?.ok === true ? { ok: true, text: 'Decision recorded (' + decisionStatus + '). The record is re-read.' } : { ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the decision was not recorded') })
          }, (error) => { setAcceptBusy(null); setAcceptNotice({ ok: false, text: errorText(error) }) })
        },
      }, acceptBusy === 'close' ? 'Submitting…' : (decisionStatus === 'deferred' ? 'Defer' : 'Reject')),
    ),
  typeof onStartWork === 'function' ? h('details', { className: 'ps-startwork' },
    h('summary', null, 'Start work'),
    row.reqId === null
      ? h('p', { className: 'ps-meta' }, 'Record the requirement in the journal first.')
      : h('form', { onSubmit: submitWork },
          h('label', { className: 'ps-field' }, h('span', null, 'Task title'), h('input', { type: 'text', value: workTitle, onChange: (event) => setWorkTitle(event.target.value) })),
          h('label', { className: 'ps-field' }, h('span', null, 'Role'), h('select', { value: workRole, onChange: (event) => setWorkRole(event.target.value) },
            ['ORCHESTRATOR', 'BACKEND', 'UX/UI', 'TESTER', 'REVIEWER', 'RESEARCH', 'DEVOPS'].map((role) => h('option', { key: role, value: role }, role)))),
          h('p', { className: 'ps-meta' }, 'The new task will link to ' + row.reqId + ' at revision ' + String(row.record?.rev ?? '—') + '.'),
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
        h('summary', null, 'Retire or supersede'),
        h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: draft.quote, onChange: (event) => setDraft({ ...draft, quote: event.target.value }) })),
        h('div', { className: 'ps-rowbtns' },
          h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'withdraw', quote: draft.quote }) }, 'Retire'),
          h('label', { className: 'ps-field' }, h('span', null, 'New requirement ID'), h('input', { value: draft.replacement, onChange: (event) => setDraft({ ...draft, replacement: event.target.value }) })),
          h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'supersede', replacement: draft.replacement, quote: draft.quote }) }, 'Supersede')),
      ),
    ),
  ),
  h(RequirementDelete, { row, onRetire }),
  ),
  )
}
