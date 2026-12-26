import { CHANGE_CLASSES, CLOSED_REQUIREMENT_STATUSES, CONTRACT_CHANGES, EVIDENCE_KEYS, REQUIREMENT_KINDS, REQUIREMENT_STATUSES, REQUIREMENT_TIERS, TRACE_STATUSES } from '../store.mjs'
import { createHash } from 'node:crypto'
import { canonical, invalid } from './analysis-mask.mjs'
import { AUTHORITY_DOCUMENT_KEYS, AUTHORITY_KINDS, AUTHORITY_MESSAGE_KEYS, AUTHORITY_OWNER_FOREIGN_KEYS, normalizeBasisObject, normalizeCriteria } from './analysis-basis.mjs'
import { criteriaHashOf } from '../mirror.mjs'

export function ambiguousOwnershipOf(record) {
  return record.data.some((data) => (data.ownerComponentId ?? '') === ''
    && record.architecture.components.filter((component) => component.owns.includes(data.id)).length > 1)
}

export function requirementSpecHash(requirement) {
  // unverified and proven are the same ANALYSIS; deferred/withdrawn/superseded/rejected are a
  // scope decision and therefore a semantic change. The reason is part of that decision.
  const parked = CLOSED_REQUIREMENT_STATUSES.has(requirement.status)
  return createHash('sha256')
    .update(JSON.stringify(canonical({
      id: requirement.id,
      kind: requirement.kind,
      text: requirement.text,
      acceptance: requirement.acceptance,
      // Optional in the stored shape: an older record without these fields keeps the SAME hash
      // it was written with, so the read side stays compatible. Adding one moves the hash and a
      // hand edit that adds or removes it is a fingerprint mismatch.
      ...(asString(requirement.capability) === '' ? {} : { capability: requirement.capability }),
      ...(asString(requirement.newRequirementWhy) === '' ? {} : { newRequirementWhy: requirement.newRequirementWhy }),
      status: parked ? requirement.status : 'active',
      reason: parked ? requirement.reason ?? '' : '',
    })))
    .digest('hex')
}

export const asString = (value) => (typeof value === 'string' ? value.trim() : '')
export const asStringArray = (value) => {
  if (typeof value === 'string') return value.trim() === '' ? [] : [value.trim()]
  if (!Array.isArray(value)) return []
  return value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim())
}
export const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
export function objectAt(value, path) {
  if (!plainObject(value)) invalid('must be an object', path)
  return value
}
export function arrayAt(value, path, fallback = []) {
  if (value === undefined) return fallback
  if (!Array.isArray(value)) invalid('must be an array', path)
  return value
}
export function uniqueIds(rows, path) {
  const seen = new Set()
  for (let at = 0; at < rows.length; at += 1) {
    const id = asString(rows[at]?.id)
    if (id === '') invalid('needs a non-empty id', `${path}[${at}]`)
    if (seen.has(id)) invalid(`duplicate id "${id}"`, `${path}[${at}]`)
    seen.add(id)
  }
  return seen
}

export function normalizeBusinessOutcome(value) {
  const raw = value === undefined ? {} : objectAt(value, 'businessOutcome')
  return {
    problem: asString(raw.problem),
    outcome: asString(raw.outcome),
    successMetrics: asStringArray(raw.successMetrics),
  }
}

export function normalizeProcessList(value, path) {
  return arrayAt(value, path).map((entry, at) => {
    const raw = objectAt(entry, `${path}[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `${path}[${at}]`)
    return {
      id,
      name: asString(raw.name) || id,
      actors: asStringArray(raw.actors),
      steps: asStringArray(raw.steps),
    }
  })
}

export function normalizeRequirements(value) {
  const rows = arrayAt(value, 'requirements').map((entry, at) => {
    const raw = objectAt(entry, `requirements[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `requirements[${at}]`)
    const kind = asString(raw.kind).toUpperCase()
    if (!REQUIREMENT_KINDS.includes(kind)) invalid(`kind must be one of ${REQUIREMENT_KINDS.join(', ')}`, `requirements[${at}].kind`)
    const status = raw.status === undefined ? 'unverified' : asString(raw.status)
    if (!REQUIREMENT_STATUSES.includes(status)) invalid(`status must be one of ${REQUIREMENT_STATUSES.join(', ')}`, `requirements[${at}].status`)
    const tier = asString(raw.tier)
    if (tier !== '' && !REQUIREMENT_TIERS.includes(tier)) invalid(`tier must be one of ${REQUIREMENT_TIERS.join(', ')}`, `requirements[${at}].tier`)
    const expiresAt = asString(raw.expiresAt)
    if (expiresAt !== '' && Number.isNaN(Date.parse(expiresAt))) invalid('expiresAt must be an ISO timestamp in UTC', `requirements[${at}].expiresAt`)
    const provenAt = asString(raw.provenAt)
    if (provenAt !== '' && Number.isNaN(Date.parse(provenAt))) invalid('provenAt must be an ISO timestamp', `requirements[${at}].provenAt`)
    const archivedAt = asString(raw.archivedAt)
    if (archivedAt !== '' && Number.isNaN(Date.parse(archivedAt))) invalid('archivedAt must be an ISO timestamp', `requirements[${at}].archivedAt`)
    const updatedAt = asString(raw.updatedAt)
    const source = normalizeSource(raw.source, `requirements[${at}].source`)
    const build = normalizeBuild(raw.build, `requirements[${at}].build`)
    const criteria = normalizeCriteria(raw.criteria, `requirements[${at}].criteria`)
    return {
      id,
      kind,
      text: asString(raw.text),
      acceptance: asStringArray(raw.acceptance),
      status,
      ...(asString(raw.capability) === '' ? {} : { capability: asString(raw.capability) }),
      ...(asString(raw.newRequirementWhy) === '' ? {} : { newRequirementWhy: asString(raw.newRequirementWhy) }),
      ...(asString(raw.forecast) === '' ? {} : { forecast: asString(raw.forecast) }),
      ...(asString(raw.falsification) === '' ? {} : { falsification: asString(raw.falsification) }),
      ...(asString(raw.reason) === '' ? {} : { reason: asString(raw.reason) }),
      // Fields written by this version are PRESERVED only when the stored record carries
      // them. Adding a default here would move every existing record's semantic fingerprint
      // on read; the defaults (tier normal, source agent) live in the helpers instead.
      ...(tier === '' ? {} : { tier }),
      ...(source === undefined ? {} : { source }),
      ...(expiresAt === '' ? {} : { expiresAt }),
      ...(asString(raw.ownerQuote) === '' ? {} : { ownerQuote: asString(raw.ownerQuote) }),
      ...(asString(raw.by) === '' ? {} : { by: asString(raw.by) }),
      ...(raw.ownerReview === true ? { ownerReview: true } : {}),
      // AN EXPLICIT FALSE IS THE CONFIRMATION'S RECORD: confirm writes draft:false, and dropping
      // the field on read made a confirmed requirement indistinguishable from one never drafted.
      ...(raw.draft === true ? { draft: true } : raw.draft === false ? { draft: false } : {}),
      ...(archivedAt === '' ? {} : { archivedAt }),
      ...(asString(raw.archiveReason) === '' ? {} : { archiveReason: asString(raw.archiveReason) }),
      ...(updatedAt === '' ? {} : { updatedAt }),
      ...(build === undefined ? {} : { build }),
      ...(provenAt === '' ? {} : { provenAt }),
      ...(asString(raw.criteriaHash) === '' ? {} : { criteriaHash: asString(raw.criteriaHash) }),
      ...(Number.isSafeInteger(raw.version) && raw.version >= 1 ? { version: raw.version } : {}),
      ...(criteria === undefined ? {} : { criteria }),
    }
  })
  uniqueIds(rows, 'requirements')
  return rows
}

/**
 * The requirement's CURRENT criteria with stable ids: explicit ids when the record carries
 * them, otherwise the acceptance list read by position (`AC-1`, `AC-2`, …). Positional
 * reading is what keeps a record written before criterion ids existed usable.
 */
export function criteriaOf(requirement) {
  const explicit = Array.isArray(requirement?.criteria) ? requirement.criteria.filter((entry) => plainObject(entry)) : []
  if (explicit.length > 0) {
    return explicit.map((entry, at) => ({ id: asString(entry.id) || `AC-${at + 1}`, text: asString(entry.text) }))
  }
  return asStringArray(requirement?.acceptance).map((text, at) => ({ id: `AC-${at + 1}`, text }))
}

/** The recorded fingerprint of one requirement's criterion set (same value the REQ carries). */
export function requirementCriteriaHash(requirement) {
  return criteriaHashOf(criteriaOf(requirement).map((criterion) => criterion.text))
}


/**
 * CT-AUTHORITY: the basis beside the legacy quote. A record written before `kind` existed keeps
 * exactly its old shape; a new basis names one of the kinds and the reference that kind carries.
 */
export function normalizeSource(value, path) {
  if (value === undefined || value === null) return undefined
  const raw = objectAt(value, path)
  const by = asString(raw.by)
  if (by !== '' && by !== 'owner' && by !== 'agent') invalid("source.by must be 'owner' or 'agent'", `${path}.by`)
  const quote = asString(raw.quote)
  const kind = asString(raw.kind)
  if (kind !== '' && !AUTHORITY_KINDS.includes(kind)) invalid(`source.kind must be one of ${AUTHORITY_KINDS.join(', ')}`, `${path}.kind`)
  const quoteHash = asString(raw.quoteHash)
  const capturedAt = asString(raw.capturedAt)
  // CT-AUTHORITY (ARCH-AUTH-2): an owner basis is the quote, its hash and the capture moment. Any
  // reference to something outside the quote is refused here, where every write path passes, so a
  // path or a message id cannot ride along beside an owner's words.
  if (kind === 'owner') {
    if (by !== 'owner') invalid("an owner basis is written by the owner: source.by must be 'owner'", `${path}.by`)
    for (const key of AUTHORITY_OWNER_FOREIGN_KEYS) {
      if (raw[key] !== undefined && raw[key] !== null) invalid(`an owner basis is the owner's quote alone; ${key} cannot be part of it`, `${path}.${key}`)
    }
    if (quote === '') invalid("an owner basis needs the owner's verbatim quote", `${path}.quote`)
    if (quoteHash === '') invalid('an owner basis needs quoteHash, the sha256 of the stored quote bytes', `${path}.quoteHash`)
    return { kind, by: 'owner', quote, quoteHash, ...(capturedAt === '' ? {} : { capturedAt }) }
  }
  const specHash = asString(raw.specHash)
  const message = normalizeBasisObject(raw.message, `${path}.message`, AUTHORITY_MESSAGE_KEYS)
  const document = normalizeBasisObject(raw.document, `${path}.document`, AUTHORITY_DOCUMENT_KEYS)
  let approval
  if (raw.approval !== undefined && raw.approval !== null) {
    const approvalRaw = objectAt(raw.approval, `${path}.approval`)
    const approvalMessage = normalizeBasisObject(approvalRaw.message, `${path}.approval.message`, AUTHORITY_MESSAGE_KEYS)
    approval = {
      ...(approvalMessage === undefined ? {} : { message: approvalMessage }),
      ...(asString(approvalRaw.specHash) === '' ? {} : { specHash: asString(approvalRaw.specHash) }),
    }
  }
  return {
    ...(by === '' ? {} : { by }),
    ...(quote === '' ? {} : { quote }),
    ...(kind === '' ? {} : { kind }),
    ...(specHash === '' ? {} : { specHash }),
    ...(message === undefined ? {} : { message }),
    ...(document === undefined ? {} : { document }),
    ...(approval === undefined ? {} : { approval }),
  }
}

export function normalizeBuild(value, path) {
  if (value === undefined || value === null) return undefined
  const raw = objectAt(value, path)
  const kind = asString(raw.kind)
  if (kind !== 'tree' && kind !== 'build') invalid("build.kind must be 'tree' or 'build'", `${path}.kind`)
  const hash = asString(raw.hash)
  if (hash === '') invalid('build.hash must not be empty', `${path}.hash`)
  return { kind, hash }
}

/**
 * One evidence entry. A string written by an earlier version stays a string (the backward
 * reading the schema promised); the contract object is the only shape this version writes.
 */
export function normalizeEvidenceEntry(value, path) {
  if (typeof value === 'string') {
    const text = value.trim()
    if (text === '') invalid('must not be empty', path)
    return text
  }
  const raw = objectAt(value, path)
  for (const key of Object.keys(raw)) {
    if (!EVIDENCE_KEYS.includes(key)) invalid(`unknown key "${key}"; evidence carries ${EVIDENCE_KEYS.join(', ')}`, `${path}.${key}`)
  }
  const runId = asString(raw.runId)
  if (runId === '') invalid('needs a runId', `${path}.runId`)
  const caseId = asString(raw.caseId)
  if (caseId === '') invalid('needs a caseId', `${path}.caseId`)
  if (!Number.isSafeInteger(raw.exitCode)) invalid('exitCode must be an integer', `${path}.exitCode`)
  const finishedAt = asString(raw.finishedAt)
  if (finishedAt === '' || Number.isNaN(Date.parse(finishedAt))) invalid('finishedAt must be an ISO timestamp', `${path}.finishedAt`)
  const covered = asStringArray(raw.coveredCriterionIds)
  if (covered.length === 0) invalid('coveredCriterionIds must name at least one criterion', `${path}.coveredCriterionIds`)
  const build = normalizeBuild(raw.build, `${path}.build`)
  if (build === undefined) invalid('needs a build', `${path}.build`)
  return {
    runId,
    build,
    finishedAt,
    exitCode: raw.exitCode,
    caseId,
    coveredCriterionIds: covered,
  }
}

export function normalizeArchitecture(value) {
  const raw = value === undefined ? {} : objectAt(value, 'architecture')
  const components = arrayAt(raw.components, 'architecture.components').map((entry, at) => {
    const item = objectAt(entry, `architecture.components[${at}]`)
    const id = asString(item.id)
    if (id === '') invalid('needs an id', `architecture.components[${at}]`)
    return {
      id,
      name: asString(item.name) || id,
      responsibility: asString(item.responsibility),
      owner: asString(item.owner),
      owns: asStringArray(item.owns),
      dependsOn: asStringArray(item.dependsOn),
    }
  })
  uniqueIds(components, 'architecture.components')
  const contractImpact = asString(raw.contractImpact)
  if (contractImpact !== '' && !CONTRACT_CHANGES.includes(contractImpact)) {
    invalid(`contractImpact must be one of ${CONTRACT_CHANGES.join(', ')} or empty`, 'architecture.contractImpact')
  }
  return { contractImpact, components }
}

export function normalizeData(value) {
  const rows = arrayAt(value, 'data').map((entry, at) => {
    const raw = objectAt(entry, `data[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `data[${at}]`)
    const ownerComponentId = asString(raw.ownerComponentId)
    return {
      id,
      name: asString(raw.name) || id,
      owner: asString(raw.owner),
      ...(ownerComponentId === '' ? {} : { ownerComponentId }),
      description: asString(raw.description),
    }
  })
  uniqueIds(rows, 'data')
  return rows
}

export function normalizeContracts(value) {
  const rows = arrayAt(value, 'contracts').map((entry, at) => {
    const raw = objectAt(entry, `contracts[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `contracts[${at}]`)
    const change = asString(raw.change)
    return {
      id,
      name: asString(raw.name) || id,
      between: asStringArray(raw.between),
      change: CONTRACT_CHANGES.includes(change) ? change : '',
      // behaviour is the owner's promise; implementation is internal and moves by migration.
      register: asString(raw.register) === 'implementation' ? 'implementation' : 'behaviour',
      description: asString(raw.description),
    }
  })
  uniqueIds(rows, 'contracts')
  return rows
}

export function normalizeInvariants(value) {
  const rows = arrayAt(value, 'invariants').map((entry, at) => {
    const raw = objectAt(entry, `invariants[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `invariants[${at}]`)
    return { id, text: asString(raw.text), scope: asString(raw.scope) }
  })
  uniqueIds(rows, 'invariants')
  return rows
}

export function normalizeDecisions(value) {
  const rows = arrayAt(value, 'decisions').map((entry, at) => {
    const raw = objectAt(entry, `decisions[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `decisions[${at}]`)
    return {
      id,
      decision: asString(raw.decision),
      rationale: asString(raw.rationale),
      alternatives: asStringArray(raw.alternatives),
      // CT-DECISION (ARCH-LINKS-1): the requirement ids a decision settles, inside this record.
      // Optional: a record written before the field existed reads as "names no requirement".
      requirementIds: asStringArray(raw.requirementIds),
      // H11/R-H41: the forecast recorded before work and the condition that would refute it.
      ...(asString(raw.forecast) === '' ? {} : { forecast: asString(raw.forecast) }),
      ...(asString(raw.falsification) === '' ? {} : { falsification: asString(raw.falsification) }),
      // R-H45: the observed fact that the forecast was measured against.
      ...(asString(raw.observation) === '' ? {} : { observation: asString(raw.observation) }),
    }
  })
  uniqueIds(rows, 'decisions')
  return rows
}

export function normalizeOpenQuestions(value) {
  const rows = arrayAt(value, 'openQuestions').map((entry, at) => {
    const raw = objectAt(entry, `openQuestions[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `openQuestions[${at}]`)
    return {
      id,
      question: asString(raw.question),
      owner: asString(raw.owner),
      blocks: raw.blocks === true,
      answer: asString(raw.answer),
    }
  })
  uniqueIds(rows, 'openQuestions')
  return rows
}

export function normalizeSizing(value) {
  const raw = value === undefined ? {} : objectAt(value, 'sizing')
  const klass = raw.class === undefined || raw.class === null ? '' : asString(raw.class)
  if (klass !== '' && !CHANGE_CLASSES.includes(klass)) invalid(`class must be one of ${CHANGE_CLASSES.join(', ')}`, 'sizing.class')
  return { class: klass, reasons: asStringArray(raw.reasons) }
}

export function normalizeDesignRef(value) {
  if (value === undefined || value === null) return null
  const raw = objectAt(value, 'designRef')
  const mapRev = raw.mapRev
  if (!Number.isSafeInteger(mapRev) || mapRev < 0) invalid('mapRev must be a non-negative integer', 'designRef.mapRev')
  const at = asString(raw.at)
  if (at !== '' && Number.isNaN(Date.parse(at))) invalid('at must be a parseable ISO timestamp', 'designRef.at')
  return {
    mapRev,
    at,
    source: asString(raw.source),
  }
}

export function normalizeTrace(value) {
  const rows = arrayAt(value, 'trace').map((entry, at) => {
    const raw = objectAt(entry, `trace[${at}]`)
    const requirementId = asString(raw.requirementId)
    if (requirementId === '') invalid('needs a requirementId', `trace[${at}]`)
    const status = raw.status === undefined ? 'planned' : asString(raw.status)
    if (!TRACE_STATUSES.includes(status)) invalid(`status must be one of ${TRACE_STATUSES.join(', ')}`, `trace[${at}].status`)
    const tasks = arrayAt(raw.tasks, `trace[${at}].tasks`, []).map((task, taskAt) => {
      const item = objectAt(task, `trace[${at}].tasks[${taskAt}]`)
      const taskId = asString(item.taskId)
      if (taskId === '') invalid('needs a taskId', `trace[${at}].tasks[${taskAt}]`)
      return {
        taskId,
        role: asString(item.role),
        at: asString(item.at),
        // One entry per accepted/admitted run. A string written by an earlier version is kept
        // as it was (backward reading); everything this version writes is the contract object.
        evidence: arrayAt(item.evidence, `trace[${at}].tasks[${taskAt}].evidence`, []).map((entry, evidenceAt) => normalizeEvidenceEntry(entry, `trace[${at}].tasks[${taskAt}].evidence[${evidenceAt}]`)),
      }
    })
    return {
      requirementId,
      processId: asString(raw.processId),
      componentId: asString(raw.componentId),
      contractIds: asStringArray(raw.contractIds),
      dataIds: asStringArray(raw.dataIds),
      status,
      tasks,
      ...(asString(raw.reason) === '' ? {} : { reason: asString(raw.reason) }),
    }
  })
  return rows
}

export function normalizeImpacts(value) {
  if (!Array.isArray(value)) return []
  return value.map((entry) => {
    if (!plainObject(entry)) return null
    return {
      id: asString(entry.id),
      at: asString(entry.at),
      source: asString(entry.source) || 'impact',
      // S4 / CT-WRITE: WHO CAUSED the reopening. An agent may re-ready past an impact it caused
      // itself (trace or analysis_impact); an impact from an owner-authored change waits for the
      // owner. A record written before this field reads as unknown origin, which the re-ready
      // rule treats as owner-caused - the conservative side.
      ...(asString(entry.by) === '' ? {} : { by: asString(entry.by) }),
      kind: asString(entry.kind) || 'requirement',
      requirementId: asString(entry.requirementId),
      targetId: asString(entry.targetId),
      change: asString(entry.change),
      status: 'pending',
      affected: plainObject(entry.affected) ? {
        requirementIds: asStringArray(entry.affected.requirementIds),
        processIds: asStringArray(entry.affected.processIds),
        componentIds: asStringArray(entry.affected.componentIds),
        contractIds: asStringArray(entry.affected.contractIds),
        dataIds: asStringArray(entry.affected.dataIds),
        taskIds: asStringArray(entry.affected.taskIds),
        global: entry.affected.global === true,
      } : { requirementIds: [], processIds: [], componentIds: [], contractIds: [], dataIds: [], taskIds: [], global: false },
    }
  }).filter((entry) => entry !== null)
}


/**
 * Strict, aggregate validation of one caller-supplied record shape.
 *
 * It walks every nested section, rejects unknown keys and invalid types/enums with the
 * exact JSON path, and collects every independent finding before anything is written. It
 * does not replace the semantic readiness check: missing acceptance, ownership roles and
 * unresolved trace are findings there, not structural projection errors.
 */
