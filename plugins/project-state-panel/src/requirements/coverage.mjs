import { h, useEffect, useState } from '../core.mjs'
import { dateTimeLabel, shortHash, shortValue } from '../store/requirement-rows.mjs'
import { errorText, readJson } from '../store/projection.mjs'
import { removeCase, runCaseCommand, saveCase } from '../store/commands.mjs'
import { CaseForm, CaseLink } from './case-form.mjs'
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
    return { measured: false, message: 'Not measured — the coverage projection has no row for ' + String(row?.id) + '.' }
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
export const COVERAGE_STATE_LABELS = { uncovered: 'not covered', verified: 'proven', stale: 'stale', failing: 'failing', flaky: 'flaky', superseded: 'superseded', retired: 'removed', unknown: 'unknown' }
export const COVERAGE_RUN_STATE_LABELS = { 'not run': 'not run', passed: 'passing', failed: 'failing', stale: 'stale' }
export const COVERAGE_REASON_LABELS = { 'no active case': 'no live case', 'criterion link': 'criterion link' }
/** The row's own reason, or the project's meaning of stale when the projection gives none. */
export function coverageReasonOf(entry) {
  const reason = String(entry?.reason ?? '').trim()
  if (reason !== '') return COVERAGE_REASON_LABELS[reason] ?? reason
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
export function CaseLimit({ remote, sessionId, caseId, onReload, requirements, target }) {
  const key = caseCacheKey(sessionId, caseId)
  const cached = CASE_RECORD_CACHE.get(key)
  const [state, setState] = useState(() => (cached === undefined ? { phase: 'loading' } : { phase: 'ready', record: cached }))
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
        const next = Number(result?.payload?.revision ?? result?.payload?.case?.revision ?? result?.payload?.record?.revision)
        if (Number.isSafeInteger(next)) setCaseRevision(next)
        CASE_RECORD_CACHE.delete(key)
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
      if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setDeprecated(false); setCaseNotice('Case deleted.'); onReload?.(); setRevision((value) => value + 1) }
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
  const saved = () => {
    CASE_RECORD_CACHE.delete(key)
    setEditing(false)
    setCaseNotice('Case saved.')
    onReload?.()
    setRevision(value => value + 1)
  }
  if (state.phase === 'loading') return null
  if (state.phase !== 'ready') return h('p', { className: 'ps-meta', role: 'status' }, 'The case record could not be read: ' + state.message)
  const record = state.record ?? {}
  const trigger = String(record.trigger ?? '').trim()
  const failsWhen = String(record.failsWhen ?? '').trim()
  const oracle = String(record.oracle ?? '').trim()
  const runs = Array.isArray(record.runs) ? record.runs : []
  const submitCase = (draft) => {
    setCaseBusy(true)
    setCaseNotice(null)
    const expectedRevision = Number(state.record?.revision ?? state.record?.rev ?? caseRevision)
    Promise.resolve(saveCase(remote, sessionId, { ...draft, id: caseId, expectedRevision })).then((result) => {
      setCaseBusy(false)
      if (result?.ok === true) saved()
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
      h('h3', null, 'Case details'),
      h(CaseForm, { caseId, record, requirements, busy: caseBusy, notice: caseNotice, onCancel: () => setEditing(false), onSubmit: submitCase, onDelete: () => { setEditing(false); setDeprecating(true) } }),
    )
  }
  return h('div', null,
    h('h3', null, 'Case details'),
    target ? h(CaseLink, { record, target, requirements, remote, sessionId, onSaved: saved }) : null,
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setEditing(true) }, 'Edit case'),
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
      h('dt', null, 'What to check'), h('dd', null, record.requirement),
      h('dt', null, 'Case'), h('dd', null, h('code', null, caseId)),
      h('dt', null, 'Requirement'), h('dd', null, record.reqId || record.requirement),
      h('dt', null, 'Criteria'), h('dd', null, record.coveredCriterionIds?.join(', ') || record.criterionId || 'No data'),
      h('dt', null, 'Source'), h('dd', null, [record.source, record.purpose, record.authorRole].filter(Boolean).join(' · ')),
      h('dt', null, 'What was checked'), h('dd', null, record.realism || 'Not recorded'),
      h('dt', null, 'Negative control'), h('dd', null, record.negativeControl || 'Not recorded'),
      h('dt', null, 'Runs'), h('dd', null, runs.length ? runs.map(run => h('p', { key: run.runId }, dateTimeLabel(run.at) + ' · ' + (run.exitCode === 0 ? 'passed' : 'failed') + ' · ' + run.runId)) : 'No runs'),
    trigger === '' ? null : h('dt', null, 'Condition'),
    trigger === '' ? null : h('dd', null, trigger),
    failsWhen === '' ? null : h('dt', null, 'When the check fails'),
    failsWhen === '' ? null : h('dd', null, failsWhen),
    oracle === '' ? null : h('dt', null, 'How to assess the result'),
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
      h('dd', { key: 'run-state-value', title: String(entry.runState ?? '') }, COVERAGE_RUN_STATE_LABELS[String(entry.runState ?? '')] ?? String(entry.runState ?? 'not recorded')),
      runEvidence === null ? null : h('dt', { key: 'finished' }, 'Completed'),
      runEvidence === null ? null : h('dd', { key: 'finished-value' }, dateTimeLabel(runEvidence.finishedAt)),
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
      h('p', { className: 'ps-evidence-state' }, h('b', { title: state }, COVERAGE_STATE_LABELS[state] ?? state), caseId === '' ? null : h('span', { className: 'ps-meta' }, ' · case ' + caseId)),
      String(entry.material ?? '') === 'missing'
        ? h('p', { className: 'ps-meta ps-material-missing', role: 'status' }, 'material unavailable' + (materialMissing.length === 0 ? '' : ' — ' + materialMissing.join(', ')))
        : null,
      h('dl', { className: 'ps-defs' }, defs),
    )
  }))
}

/** The cases and runs a criterion change puts back on the owner's plate. */
export function criterionImpact(coverage, row) {
  const result = requirementCoverageOf(coverage, row)
  if (result.measured !== true) return ''
  const affected = result.rows
    .filter((entry) => String(entry?.case ?? '') !== '' || String(entry?.run ?? '') !== '')
    .map((entry) => [String(entry?.case ?? ''), String(entry?.run ?? '')].filter((part) => part !== '').join(' / '))
  return affected.length === 0 ? '' : ' Affected cases and evidence: ' + affected.join(', ') + '.'
}

/** The requirement's path: owner capability, tasks, decisions, basis document and case library. */
export function RequirementPath({ row, onOpenMode, onOpenDocument }) {
  const trace = Array.isArray(row?.record?.trace) ? row.record.trace : []
  const tasks = trace.filter((entry) => String(entry?.requirementId ?? '') === String(row?.id ?? '')).flatMap((entry) => Array.isArray(entry.tasks) ? entry.tasks : [])
  const decisions = Array.isArray(row?.record?.decisions) ? row.record.decisions.filter((entry) => Array.isArray(entry?.requirementIds) && entry.requirementIds.map(String).includes(String(row?.id ?? ''))) : []
  const document = row?.source?.document ?? null
  const docPath = document === null ? '' : String(document.path ?? '')
  const section = document === null ? '' : String(document.section ?? '')
  const missing = []
  if (String(row?.capability ?? '') === '') missing.push('capability')
  if (docPath === '') missing.push('document')
  if (tasks.length === 0) missing.push('task link')
  if (decisions.length === 0) missing.push('decision link')
  const open = (mode) => { if (typeof onOpenMode === 'function') onOpenMode(mode, row.reqId ?? null) }
  const openDoc = () => { if (typeof onOpenDocument === 'function' && docPath !== '') onOpenDocument({ path: docPath, section }) }
  return h('section', { className: 'ps-sec ps-reqpath' },
    h('h3', null, 'Requirement links'),
    String(row?.capability ?? '') === ''
      ? h('p', { className: 'ps-meta' }, 'Capability is not recorded: add what the user or caller gets.')
      : h('p', { className: 'ps-meta' }, 'Why: ' + row.capability),
    missing.length === 0 ? null : h('p', { className: 'ps-meta', role: 'status' }, 'Missing: ' + missing.join(', ') + '.'),
    h('p', { className: 'ps-meta ps-pathlinks' }, 'Tasks: ',
      tasks.length === 0 ? 'no linked tasks' : tasks.map((task, index) => h('button', { key: String(task?.id ?? index), type: 'button', className: 'ps-btn small', onClick: () => open('board') }, String(task?.taskId ?? task?.id ?? 'task')))),
    h('p', { className: 'ps-meta ps-pathlinks' }, 'Decisions: ',
      decisions.length === 0 ? 'no linked decisions' : decisions.map((decision, index) => h('button', { key: String(decision?.id ?? index), type: 'button', className: 'ps-btn small', onClick: () => open('plan') }, String(decision?.id ?? 'decision')))),
    h('p', { className: 'ps-meta ps-pathlinks' }, 'Document: ',
      docPath === '' ? 'not recorded' : h('button', { type: 'button', className: 'ps-btn small', title: section === '' ? docPath : docPath + ' § ' + section, onClick: openDoc }, docPath + (section === '' ? '' : ' § ' + section))),
    h('p', { className: 'ps-meta ps-pathlinks' }, 'Cases and runs: ',
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => open('trace') }, 'Open library')),
  )
}

/* THE OWNER'S FORMS (MC-1..MC-3), drawn IN THE PAGE: a section above the list, never a
   dialog. Nothing here covers the rows; the list keeps its height and place. */
