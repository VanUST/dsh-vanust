import { invalid } from './analysis-mask.mjs'
import { addCompletionContextFindings, normalizeArchitectVerdict } from './analysis-completion-rules.mjs'
import { asString, asStringArray, normalizeArchitecture, normalizeBusinessOutcome, normalizeContracts, normalizeData, normalizeDecisions, normalizeDesignRef, normalizeImpacts, normalizeInvariants, normalizeOpenQuestions, normalizeProcessList, normalizeRequirements, normalizeSizing, normalizeTrace, objectAt, uniqueIds } from './analysis-normalize.mjs'
import { CHANGE_CLASSES, RECORD_STATUSES, SCHEMA_VERSION } from '../store.mjs'
import { basisShapeOf } from './analysis-basis.mjs'
export const TOP_LEVEL_KEYS = new Set([
  'schemaVersion', 'id', 'rev', 'status', 'createdAt', 'updatedAt', 'updatedBy',
  'title', 'requestedSolution', 'businessOutcome', 'process', 'requirements',
  'architecture', 'data', 'contracts', 'invariants', 'decisions', 'openQuestions',
  'sizing', 'designRef', 'goalId', 'goalHistory', 'trace', 'pendingImpacts',
  'fingerprint', 'history', 'human', 'architectVerdict', 'approvals', 'productAcceptances', 'consentOperations', 'decisionVersions', 'planRevisions',
])
/** Validate and normalize one stored document. Throws AnalysisError on a structural defect. */
export function normalizeRecord(raw, initiative, options = {}) {
  const input = objectAt(raw, 'record')
  if (input.id !== undefined && asString(input.id) !== initiative) invalid(`id "${asString(input.id)}" does not match the file name "${initiative}"`, 'id')
  const process = input.process === undefined ? {} : objectAt(input.process, 'process')
  const current = normalizeProcessList(process.current, 'process.current')
  const target = normalizeProcessList(process.target, 'process.target')
  uniqueIds([...current, ...target], 'process')
  const record = {
    schemaVersion: SCHEMA_VERSION,
    id: initiative,
    rev: Number.isSafeInteger(input.rev) ? input.rev : 0,
    status: input.status === undefined ? 'draft' : asString(input.status),
    createdAt: asString(input.createdAt),
    updatedAt: asString(input.updatedAt),
    updatedBy: asString(input.updatedBy) || 'agent',
    title: asString(input.title),
    ...(input.human === undefined ? {} : { human: input.human }),
    requestedSolution: asString(input.requestedSolution),
    businessOutcome: normalizeBusinessOutcome(input.businessOutcome),
    process: { current, target },
    requirements: normalizeRequirements(input.requirements),
    architecture: normalizeArchitecture(input.architecture),
    data: normalizeData(input.data),
    contracts: normalizeContracts(input.contracts),
    invariants: normalizeInvariants(input.invariants),
    decisions: normalizeDecisions(input.decisions),
    openQuestions: normalizeOpenQuestions(input.openQuestions),
    sizing: normalizeSizing(input.sizing),
    designRef: normalizeDesignRef(input.designRef),
    goalId: asString(input.goalId),
    goalHistory: [...new Set(asStringArray(input.goalHistory))],
    trace: normalizeTrace(input.trace),
    pendingImpacts: normalizeImpacts(input.pendingImpacts),
    fingerprint: asString(input.fingerprint),
    history: Array.isArray(input.history) ? input.history.slice(-50) : [],
    ...(input.architectVerdict === undefined ? {} : { architectVerdict: normalizeArchitectVerdict(input.architectVerdict) }),
    ...(Array.isArray(input.approvals) ? { approvals: input.approvals } : {}),
    ...(Array.isArray(input.productAcceptances) ? { productAcceptances: input.productAcceptances } : {}),
    ...(Array.isArray(input.consentOperations) ? { consentOperations: input.consentOperations } : {}),
    ...(Array.isArray(input.decisionVersions) ? { decisionVersions: input.decisionVersions } : {}),
    ...(Array.isArray(input.planRevisions) ? { planRevisions: input.planRevisions } : {}),
  }
  if (!RECORD_STATUSES.includes(record.status)) invalid(`status must be one of ${RECORD_STATUSES.join(', ')}`, 'status')
  const requirementIds = new Set(record.requirements.map((entry) => entry.id))
  const processIds = new Set([...current, ...target].map((entry) => entry.id))
  const componentIds = new Set(record.architecture.components.map((entry) => entry.id))
  const contractIds = new Set(record.contracts.map((entry) => entry.id))
  const dataIds = new Set(record.data.map((entry) => entry.id))
  for (let at = 0; at < record.trace.length; at += 1) {
    const row = record.trace[at]
    if (!requirementIds.has(row.requirementId)) invalid(`unknown requirementId "${row.requirementId}"`, `trace[${at}].requirementId`)
    if (row.processId !== '' && !processIds.has(row.processId)) invalid(`unknown processId "${row.processId}"`, `trace[${at}].processId`)
    if (row.componentId !== '' && !componentIds.has(row.componentId)) invalid(`unknown componentId "${row.componentId}"`, `trace[${at}].componentId`)
    for (const id of row.contractIds) if (!contractIds.has(id)) invalid(`unknown contract id "${id}"`, `trace[${at}].contractIds`)
    for (const id of row.dataIds) if (!dataIds.has(id)) invalid(`unknown data id "${id}"`, `trace[${at}].dataIds`)
  }
  for (let at = 0; at < record.architecture.components.length; at += 1) {
    for (const dependency of record.architecture.components[at].dependsOn) {
      if (!componentIds.has(dependency)) invalid(`unknown dependency "${dependency}"`, `architecture.components[${at}].dependsOn`)
    }
    for (const owned of record.architecture.components[at].owns) {
      if (!dataIds.has(owned)) invalid(`unknown owned data "${owned}"`, `architecture.components[${at}].owns`)
    }
  }
  // CT-DECISION (ARCH-LINKS-1): a decision may name only requirements of THIS record. There is no
  // separate link store, so an id outside the record is a broken document, not a later check.
  for (let at = 0; at < record.decisions.length; at += 1) {
    for (const id of record.decisions[at].requirementIds) {
      if (!requirementIds.has(id)) invalid(`unknown requirementId "${id}"`, `decisions[${at}].requirementIds`)
    }
  }
  // data.ownerComponentId is canonical; components[].owns is legacy input and a derived
  // projection. A unique legacy owner migrates losslessly; a conflict or two owners is an
  // invalid record on WRITE (the aggregate validator reports it with the exact path). On
  // READ an older ambiguous record stays legible and byte-faithful, so it is not silently
  // assigned an owner and its stored fingerprint still matches.
  const ambiguous = record.data.some((data) => (data.ownerComponentId ?? '') === '' && record.architecture.components.filter((component) => component.owns.includes(data.id)).length > 1)
  if (options.allowAmbiguousOwnership === true && ambiguous) return record
  for (const data of record.data) {
    const legacyOwners = record.architecture.components
      .filter((component) => component.owns.includes(data.id))
      .map((component) => component.id)
    const canonicalOwner = data.ownerComponentId ?? ''
    if (canonicalOwner !== '' && !componentIds.has(canonicalOwner)) {
      invalid(`unknown ownerComponentId "${canonicalOwner}"`, `data[${record.data.indexOf(data)}].ownerComponentId`)
    }
    if (canonicalOwner !== '' && legacyOwners.length > 0 && (legacyOwners.length !== 1 || legacyOwners[0] !== canonicalOwner)) {
      invalid('canonical ownerComponentId contradicts legacy owns', `data[${record.data.indexOf(data)}].ownerComponentId`)
    }
    if (canonicalOwner === '' && legacyOwners.length > 1) {
      invalid('legacy owns has more than one owner', `data[${record.data.indexOf(data)}].id`)
    }
    if (canonicalOwner === '' && legacyOwners.length === 1) data.ownerComponentId = legacyOwners[0]
  }
  for (const component of record.architecture.components) {
    component.owns = record.data.filter((data) => (data.ownerComponentId ?? '') === component.id).map((data) => data.id)
  }
  return record
}
/** A complete-enough record for a fresh initiative; every field is explicit. */
export function emptyRecord(initiative, at = new Date().toISOString()) {
  return normalizeRecord({
    schemaVersion: SCHEMA_VERSION,
    id: initiative,
    rev: 0,
    status: 'draft',
    createdAt: at,
    updatedAt: at,
    updatedBy: 'agent',
    title: '',
    requestedSolution: '',
    businessOutcome: {},
    process: { current: [], target: [] },
    requirements: [],
    architecture: { contractImpact: '', components: [] },
    data: [],
    contracts: [],
    invariants: [],
    decisions: [],
    openQuestions: [],
    sizing: {},
    designRef: null,
    goalId: '',
    goalHistory: [],
    trace: [],
    pendingImpacts: [],
    fingerprint: '',
    history: [],
  }, initiative)
}
export function addFinding(findings, code, severity, path, message) {
  findings.push({ code, severity, path, message })
}
/**
 * Completeness: the part a shape validator cannot see.
 *
 * @param record - A normalized record.
 * @param context - `{ fingerprintMatches }`.
 * @returns `{ ok, findings, errors, warnings }` where `ok` means no error-severity finding.
 */
export function checkRecord(record, context = {}) {
  const findings = []
  if (asString(record.businessOutcome.problem) === '') addFinding(findings, 'missing_business_problem', 'error', 'businessOutcome.problem', 'state the business problem the initiative exists to solve')
  if (asString(record.businessOutcome.outcome) === '') addFinding(findings, 'missing_business_outcome', 'error', 'businessOutcome.outcome', 'state the business outcome, separate from the requested solution')
  if (record.requestedSolution === '') addFinding(findings, 'missing_requested_solution', 'error', 'requestedSolution', 'record what was asked for, separately from the business outcome')
  if (record.process.current.length === 0 && record.process.target.length === 0) addFinding(findings, 'missing_process', 'error', 'process', 'name the current and/or target process')
  if (record.architecture.components.length === 0) addFinding(findings, 'missing_architecture', 'error', 'architecture.components', 'name at least one component and who owns it')
  if (record.requirements.length === 0) addFinding(findings, 'missing_requirements', 'error', 'requirements', 'name at least one BR/FR/NFR requirement')
  if (record.sizing.class === '') addFinding(findings, 'missing_change_class', 'error', 'sizing.class', `classify the change as one of ${CHANGE_CLASSES.join(', ')}`)

  for (let at = 0; at < record.requirements.length; at += 1) {
    const requirement = record.requirements[at]
    const path = `requirements[${at}]`
    if (requirement.text === '') addFinding(findings, 'missing_requirement_text', 'error', `${path}.text`, 'state the requirement')
    if (requirement.acceptance.length === 0) addFinding(findings, 'missing_acceptance', 'error', `${path}.acceptance`, `requirement "${requirement.id}" has no acceptance criterion`)
    if (asString(requirement.capability) === '') {
      addFinding(findings, 'capability_missing', 'warning', `${path}.capability`, `requirement "${requirement.id}" states no capability; add one when the requirement is rewritten. Existing records are not rewritten by the read path.`)
    }
    // A BASIS IS CHECKED FOR SHAPE BEFORE THE PROOF, NOT AT IT. A requirement with no usable source
    // can be written, read and delegated; the gap surfaces only when an independent run is refused
    // (authority_missing), which is exactly the round trip the owner wants removed. The warning is
    // not a refusal: the deep verification stays authorityOf's job at the proof.
    if (requirement.draft !== true) {
      const basis = basisShapeOf(requirement)
      if (basis.code !== null) {
        addFinding(findings, 'requirement_basis_missing', 'warning', `${path}.source`, `requirement "${requirement.id}" carries no usable basis (${basis.code}): an independent run over it will be refused, so the proof cannot be accepted. Record the owner's message, the versioned document section, or the proposal with the owner's approval before the run`)
      }
    }
    if ((requirement.status === 'deferred' || requirement.status === 'rejected') && asString(requirement.reason) === '') {
      addFinding(findings, 'deferred_without_reason', 'error', `${path}.reason`, `requirement "${requirement.id}" is ${requirement.status} without a reason`)
    }
    if (requirement.status === 'withdrawn' && asString(requirement.ownerQuote) === '') {
      addFinding(findings, 'withdrawn_without_owner_quote', 'error', `${path}.ownerQuote`, `requirement "${requirement.id}" is withdrawn without the owner's words`)
    }
    if (requirement.status === 'superseded' && asString(requirement.by) === '') {
      addFinding(findings, 'superseded_without_replacement', 'error', `${path}.by`, `requirement "${requirement.id}" is superseded without naming the replacing requirement`)
    }
    const rows = record.trace.filter((row) => row.requirementId === requirement.id)
    if (requirement.status === 'proven') {
      if (!rows.some((row) => row.status === 'proven')) addFinding(findings, 'proven_without_trace', 'error', path, `requirement "${requirement.id}" is proven but no trace row proves it`)
      for (const row of rows.filter((entry) => entry.status === 'proven')) {
        if (!row.tasks.some((task) => task.evidence.length > 0)) {
          addFinding(findings, 'proven_without_evidence', 'error', path, `requirement "${requirement.id}" is proven without task evidence`)
        }
      }
    } else {
      // A ROW THAT STILL CLAIMS PROVEN CONTRADICTS THE REQUIREMENT. The write path now updates the
      // row in the same revision; a hand edit that skips it is named here instead of standing.
      for (const row of rows.filter((entry) => entry.status === 'proven')) {
        addFinding(findings, 'trace_claims_proof', 'error', `trace.${requirement.id}`, `requirement "${requirement.id}" is ${requirement.status} but its trace row still claims proven`)
      }
    }
  }

  for (let at = 0; at < record.architecture.components.length; at += 1) {
    const component = record.architecture.components[at]
    if (component.owner === '') addFinding(findings, 'missing_component_ownership', 'error', `architecture.components[${at}].owner`, `component "${component.id}" has no owner`)
  }
  for (let at = 0; at < record.data.length; at += 1) {
    const item = record.data[at]
    if (item.owner === '') addFinding(findings, 'missing_data_ownership', 'error', `data[${at}].owner`, `data "${item.id}" has no owner`)
    const legacyOwners = record.architecture.components.filter((component) => component.owns.includes(item.id))
    if ((item.ownerComponentId ?? '') === '' && legacyOwners.length > 1) {
      addFinding(findings, 'ownership_ambiguous_compat', 'warning', `data[${at}]`, `legacy data "${item.id}" has multiple owners (${legacyOwners.map((component) => component.id).join(', ')}); read-compatible, but resolve it to one ownerComponentId before editing`)
    }
  }
  if (record.architecture.contractImpact === '') {
    addFinding(findings, 'missing_contract_impact', 'error', 'architecture.contractImpact', 'state the contract impact, even when it is "none"')
  } else if (record.contracts.length === 0 && record.architecture.contractImpact !== 'none' && record.architecture.components.length > 0) {
    addFinding(findings, 'missing_contract_impact', 'error', 'contracts', 'declare a contract or set architecture.contractImpact to "none"')
  } else if (record.contracts.length > 0 && record.architecture.contractImpact === 'none') {
    addFinding(findings, 'contract_impact_contradiction', 'error', 'architecture.contractImpact', 'contracts are declared while contractImpact says "none"')
  }
  for (let at = 0; at < record.contracts.length; at += 1) {
    if (record.contracts[at].change === '') addFinding(findings, 'missing_contract_impact', 'error', `contracts[${at}].change`, `contract "${record.contracts[at].id}" has no impact verdict`)
  }

  const traced = new Set(record.trace.map((row) => row.requirementId))
  for (let at = 0; at < record.requirements.length; at += 1) {
    const requirement = record.requirements[at]
    if (traced.has(requirement.id)) continue
    // Only a requirement CLAIMED FOR THE BUILD needs a process/component mapping. `planned` is
    // the legacy word for that claim; unverified, violated, backlog and the closed statuses are
    // not mapped yet and must not block a record that truthfully says so.
    if (requirement.status !== 'planned') continue
    addFinding(findings, 'unresolved_trace', 'error', `requirements[${at}]`, `requirement "${requirement.id}" has no trace row to a process and component`)
  }
  for (let at = 0; at < record.trace.length; at += 1) {
    const row = record.trace[at]
    const path = `trace[${at}]`
    if (row.processId === '') addFinding(findings, 'unresolved_trace', 'error', `${path}.processId`, `trace for "${row.requirementId}" names no process`)
    if (row.componentId === '') addFinding(findings, 'unresolved_trace', 'error', `${path}.componentId`, `trace for "${row.requirementId}" names no component`)
    if (row.status === 'proven') {
      if (row.tasks.length === 0) addFinding(findings, 'proven_without_task', 'error', path, `trace for "${row.requirementId}" is proven with no task`)
      if (!row.tasks.some((task) => task.evidence.length > 0)) addFinding(findings, 'proven_without_evidence', 'error', path, `trace for "${row.requirementId}" is proven with no evidence`)
    }
    if (row.status === 'deferred' && asString(row.reason) === '') addFinding(findings, 'deferred_without_reason', 'error', `${path}.reason`, `trace for "${row.requirementId}" is deferred without a reason`)
  }

  // A DECISION IS NOT A REQUIREMENT. A requirement states an obligation and is checked; a decision
  // states a CHOICE, and without the path it rejected a reader cannot tell the choice from a
  // restated obligation. This is a WARNING, never an error: the owner's decision is accepted, the
  // record stays ready, and an existing decision is not rewritten behind the owner's back. The
  // message names the missing field and the fix, because a warning that only says "add an
  // alternative" leaves the reader to guess the shape.
  for (let at = 0; at < record.decisions.length; at += 1) {
    const decision = record.decisions[at]
    if (decision.alternatives.length > 0) continue
    addFinding(findings, 'decision_without_alternative', 'warning', `decisions[${at}].alternatives`, `decision "${decision.id}" names no rejected alternative; add decisions[${at}].alternatives: ["<the path not taken> - rejected because <why>"] through analysis_upsert, or say in rationale why the chosen path is better. The record stays ready and the decision is accepted: this is a warning, not a refusal.`)
  }

  for (let at = 0; at < record.openQuestions.length; at += 1) {
    const question = record.openQuestions[at]
    if (question.blocks && question.answer === '') addFinding(findings, 'unresolved_open_question', 'error', `openQuestions[${at}]`, `blocking question "${question.id}" has no answer`)
  }
  for (let at = 0; at < record.pendingImpacts.length; at += 1) {
    const impact = record.pendingImpacts[at]
    addFinding(findings, 'pending_impact', 'error', `pendingImpacts[${at}]`, `unresolved impact "${impact.id}" (${impact.change || impact.kind})`)
  }
  if (context.fingerprintMatches === false) {
    addFinding(findings, 'fingerprint_mismatch', 'error', 'fingerprint', 'the semantic contents no longer match the recorded fingerprint; the file was edited outside analysis_upsert')
  }
  if (context.legacyFingerprint === true) {
    addFinding(findings, 'legacy_fingerprint', 'warning', 'fingerprint', `the stored fingerprint matches the ${context.legacyVersion || 'legacy'} algorithm; the record is recognised as legacy, and the next analysis_upsert migrates it to the current schema`)
  }
  const errors = findings.filter((finding) => finding.severity === 'error').length
  return { ok: errors === 0, findings, errors, warnings: findings.length - errors }
}

/**
 * Completion is a different question from readiness: every requirement has to be proven
 * with task+evidence, or explicitly deferred/rejected with a reason.
 */
export function completionOf(record, readiness = checkRecord(record), context = {}) {
  const counts = { total: record.requirements.length, proven: 0, deferred: 0, rejected: 0, planned: 0, unverified: 0, violated: 0, withdrawn: 0, superseded: 0 }
  const findings = []
  for (const requirement of record.requirements) {
    counts[requirement.status] = (counts[requirement.status] ?? 0) + 1
    if (requirement.status === 'planned' || requirement.status === 'unverified' || requirement.status === 'violated') {
      addFinding(findings, 'requirement_not_resolved', 'error', `requirements.${requirement.id}`, `requirement "${requirement.id}" is ${requirement.status === 'planned' ? 'still planned' : requirement.status}; prove it or defer it explicitly`)
      continue
    }
    if (requirement.status === 'proven') {
      const rows = record.trace.filter((row) => row.requirementId === requirement.id)
      const proven = rows.filter((row) => row.status === 'proven')
      if (proven.length === 0) addFinding(findings, 'proven_without_trace', 'error', `requirements.${requirement.id}`, `requirement "${requirement.id}" is proven without a trace row`)
      if (!proven.some((row) => row.tasks.some((task) => task.evidence.length > 0))) {
        addFinding(findings, 'proven_without_evidence', 'error', `requirements.${requirement.id}`, `requirement "${requirement.id}" is proven without task evidence`)
      }
      for (const row of rows.filter((entry) => entry.status === 'planned' || entry.status === 'in_progress')) {
        addFinding(findings, 'trace_not_resolved', 'error', `trace.${requirement.id}`, `requirement "${requirement.id}" is proven but a trace row is still ${row.status}`)
      }
    }
    if ((requirement.status === 'deferred' || requirement.status === 'rejected') && asString(requirement.reason) === '') {
      addFinding(findings, 'deferred_without_reason', 'error', `requirements.${requirement.id}.reason`, `requirement "${requirement.id}" is ${requirement.status} without a reason`)
    }
  }
  if (context.registry !== undefined) addCompletionContextFindings(findings, record, context, addFinding)
  const errors = findings.filter((finding) => finding.severity === 'error').length
  return {
    ok: readiness.ok && errors === 0,
    state: readiness.ok && errors === 0 ? 'complete' : 'in_progress',
    counts,
    findings,
    errors,
    ...(context.registry === undefined ? {} : { registry: { path: context.registry.path, fingerprint: context.registry.fingerprint, current: context.registry.current }, planFingerprint: context.plan?.fingerprint ?? null }),
    message: readiness.ok && errors === 0
      ? `${counts.proven} proven, ${counts.deferred} deferred, ${counts.rejected} rejected`
      : 'the initiative is not finished: resolve the findings or defer each requirement explicitly',
  }
}

