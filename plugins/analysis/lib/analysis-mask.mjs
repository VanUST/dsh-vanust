import { createHash } from 'node:crypto'
import { CLOSED_REQUIREMENT_STATUSES, asString, asStringArray, plainObject, requirementMap } from '../store.mjs'
/** The fields that decide whether an analysis is still the analysis the caller read. */
export const SEMANTIC_FIELDS = [
  'title',
  'requestedSolution',
  'businessOutcome',
  'process',
  'requirements',
  'architecture',
  'data',
  'contracts',
  'invariants',
  'decisions',
  'openQuestions',
  'sizing',
  'designRef',
  'goalId',
  'goalHistory',
  'status',
]
/**
 * Top-level object patches merge one level. Among arrays, `requirements` and `trace` merge by id
 * (see mergePatchByIds); every other array is a replacement.
 */
export const OBJECT_PATCHES = new Set(['businessOutcome', 'process', 'architecture', 'sizing', 'designRef'])
/** The only fields a patch may carry. Trace is edited explicitly, never inferred. */
export const PATCHABLE = new Set([
  ...SEMANTIC_FIELDS,
  'trace', 'architectVerdict', 'approvals', 'productAcceptances', 'decisionVersions', 'planRevisions',
])

/**
 * The requirement fields an AGENT may name in a patch (CT-WRITE, ARCH-WRITE-1). Execution state is
 * the requirement's status; everything else - text, criteria, the basis, the plan edges - is the
 * owner's words and the agent never authors it.
 */
export const AGENT_REQUIREMENT_KEYS = ['id', 'status', 'forecast', 'falsification']

/**
 * M2: a NEW requirement row may be proposed by the agent as a draft with a proposal basis; the
 * owner confirms it through the intake confirm path. The allowed keys are the proposal's content
 * only - an existing row keeps the execution-state mask above and every owner-only field (reason,
 * ownerQuote, expiresAt, by, build, provenAt, archivedAt, tier) stays refused.
 */
export const AGENT_PROPOSAL_KEYS = ['id', 'kind', 'text', 'acceptance', 'capability', 'status', 'draft', 'source', 'newRequirementWhy', 'expectedRev', 'forecast', 'falsification']
/** The decision fields an agent may add or revise; the rest of a decision is the owner's. */
export const AGENT_DECISION_KEYS = ['id', 'forecast', 'falsification', 'observation']

/**
 * The seven plan fields and the decisions an architect may record. They are proposals the owner
 * still approves as a new snapshot; every other agent role stays on the execution-state mask.
 * Requirement text, criteria, basis, approvals and consent remain owner-only for every role.
 */
export const ARCHITECT_PLAN_FIELDS = ['title', 'requestedSolution', 'businessOutcome', 'process', 'architecture', 'sizing', 'decisions']

/**
 * The first field of a patch the owner alone may write, as a JSON path, or null.
 *
 * Trace (and the evidence under its tasks) is execution state and allowed whole: its rows carry the
 * requirement link, the process and component mapping and the measured runs. Proof runs are an
 * INPUT to the write, not a patch field, so they never reach this check.
 */
export function ownerFieldIn(patch, { reReady = false, current = undefined, role = '' } = {}) {
  const existing = new Set((Array.isArray(current?.requirements) ? current.requirements : []).map((row) => asString(row?.id)))
  const architect = String(role ?? '').trim().toLowerCase() === 'architect'
  for (const key of Object.keys(patch)) {
    if (key === 'trace' || key === 'architectVerdict') continue
    if (key === 'status' && reReady) continue
    if (key === 'decisions') {
      if (architect) continue
      const rows = Array.isArray(patch.decisions) ? patch.decisions : []
      const existing = Array.isArray(current?.decisions) ? current.decisions : []
      if (rows.length !== existing.length) return 'decisions'
      for (let at = 0; at < rows.length; at += 1) {
        const row = rows[at]
        const original = existing[at]
        if (!plainObject(row) || !plainObject(original) || asString(row.id) !== asString(original.id)) return `decisions[${at}]`
        for (const field of Object.keys(row)) {
          if (AGENT_DECISION_KEYS.includes(field) && field !== 'id') continue
          if (!Object.prototype.hasOwnProperty.call(original, field) || JSON.stringify(row[field]) !== JSON.stringify(original[field])) return `decisions[${at}].${field}`
        }
        for (const field of Object.keys(original)) {
          if (AGENT_DECISION_KEYS.includes(field) && field !== 'id') {
            if (!Object.prototype.hasOwnProperty.call(row, field)) return `decisions[${at}].${field}`
            continue
          }
          if (!Object.prototype.hasOwnProperty.call(row, field) || JSON.stringify(row[field]) !== JSON.stringify(original[field])) return `decisions[${at}].${field}`
        }
      }
      continue
    }
    if (key !== 'requirements') {
      if (architect && ARCHITECT_PLAN_FIELDS.includes(key)) continue
      return key
    }
    const rows = Array.isArray(patch.requirements) ? patch.requirements : []
    for (let at = 0; at < rows.length; at += 1) {
      if (!plainObject(rows[at])) continue
      const row = rows[at]
      const proposed = !existing.has(asString(row.id)) && row.draft === true && asString(row.source?.kind) === 'proposal'
      for (const field of Object.keys(row)) {
        // E-W2a: the delta's control field names a revision, not content; the mask judges the
        // fields the delta would write.
        if (field === 'expectedRev') continue
        const allowed = AGENT_REQUIREMENT_KEYS.includes(field) || (proposed && AGENT_PROPOSAL_KEYS.includes(field))
        if (!allowed) return `requirements[${at}].${field}`
      }
    }
  }
  return null
}

/**
 * S4 / CT-WRITE: the ONE record field an agent may set is `status`, and only back to `ready` after
 * an impact it is resolving. Returning the record to ready is readiness mechanics, not authorship:
 * the impact was recorded, the orchestrator reviewed it, and no owner words moved.
 *
 * The conditions are the rule, not a formality. The record must be a reopened draft with a pending
 * impact; the write must resolve EVERY pending impact; and every resolved impact must come from an
 * execution-state change (the agent's trace edit or analysis_impact) - an impact from an
 * owner-authored change waits for the owner, who confirms it from the panel.
 *
 * @returns null when this is a legitimate re-ready, or the refusal.
 */
export function agentReReadyRefusal(current, status, resolveImpacts) {
  const refuse = (message) => ({
    ok: false,
    code: 'owner_only_field',
    currentRev: current.rev,
    field: 'status',
    message: `status is owner-authored: ${message} Nothing was written.`,
  })
  if (status !== 'ready') return refuse(`an agent re-readies a reopened record; "${status}" is the owner's call from the panel edit.`)
  if (current.status !== 'draft') return refuse(`"${current.id}" is ${current.status}; only a reopened (draft) record is re-readied by the orchestrator.`)
  const pending = Array.isArray(current.pendingImpacts) ? current.pendingImpacts : []
  if (pending.length === 0) return refuse(`"${current.id}" has no pending impact to resolve; the orchestrator re-readies AFTER an impact, the owner sets readiness otherwise.`)
  const resolving = resolveImpacts === 'all' ? new Set(pending.map((impact) => impact.id)) : new Set(asStringArray(resolveImpacts))
  const unresolved = pending.filter((impact) => !resolving.has(impact.id))
  if (unresolved.length > 0) {
    return refuse(`"${current.id}" still has ${unresolved.length} unresolved impact(s) (${unresolved.map((impact) => impact.id).join(', ')}); resolve them in this write.`)
  }
  for (const impact of pending) {
    if (impact.source === 'analysis_impact' || asString(impact.by) === 'agent') continue
    return {
      ok: false,
      code: 'owner_confirm_required',
      currentRev: current.rev,
      impactId: impact.id,
      message: `impact "${impact.id}" (${impact.change}) came from an owner-authored change; the owner confirms it from the panel, an agent cannot re-ready past it. Nothing was written.`,
    }
  }
  return null
}

/** The requirement fields whose value is the owner's words. */
export const OWNER_REQUIREMENT_FIELDS = ['kind', 'text', 'acceptance', 'capability', 'newRequirementWhy', 'source', 'status', 'reason', 'draft', 'ownerQuote', 'expiresAt', 'tier']

/**
 * S4: READINESS MUST NOT BECOME A SECOND AUTHORING DOOR. This names the first owner-authored thing
 * a write moved, or null. The record status, the trace and its mapping, and the requirement status
 * of an open requirement are execution state and deliberately not here; a closed status is the
 * owner's decision, so it is (requirementSpecHash already treats those as semantic).
 */
export function ownerAuthorshipMoved(before, after) {
  // canonical() returns a re-ordered COPY, so two equal objects are never the same reference:
  // the comparison has to be over its stable JSON text.
  const stable = (value) => JSON.stringify(canonical(value))
  for (const key of SEMANTIC_FIELDS) {
    if (key === 'requirements' || key === 'status') continue
    if (key === 'decisions') {
      // A decision's forecast/falsification is the agent's revision; the rest of the decision
      // (id, text, rationale, alternatives, links) remains owner-authored. Compare the short
      // list, not the whole object, so readiness does not become a second authorship door.
      const withoutForecast = (rows) => (Array.isArray(rows) ? rows : []).map((row) => {
        if (!plainObject(row)) return row
        const { forecast, falsification, observation, ...rest } = row
        return rest
      })
      if (stable(withoutForecast(before.decisions)) !== stable(withoutForecast(after.decisions))) return 'decisions is owner-authored and changed'
      continue
    }
    if (stable(before[key]) !== stable(after[key])) return `${key} is owner-authored and changed`
  }
  const previous = requirementMap(before.requirements ?? [])
  for (const requirement of after.requirements ?? []) {
    const original = previous.get(requirement.id)
    if (original === undefined) {
      // The agent's proposal door is not authorship: a NEW draft with a proposal basis is
      // allowed by ownerFieldIn above, so readiness must not turn it into an owner text.
      if (requirement.draft === true && asString(requirement.source?.kind) === 'proposal') continue
      return `requirement "${requirement.id}" is a new owner-authored requirement`
    }
    const parkedAfter = CLOSED_REQUIREMENT_STATUSES.has(requirement.status)
    const parkedBefore = CLOSED_REQUIREMENT_STATUSES.has(original.status)
    for (const field of OWNER_REQUIREMENT_FIELDS) {
      let wanted = stable(requirement[field])
      let was = stable(original[field])
      // An open requirement's status is execution state; a closed one is the owner's decision.
      if (field === 'status') {
        wanted = parkedAfter ? requirement.status : 'active'
        was = parkedBefore ? original.status : 'active'
      }
      // The reason belongs to a decision; on an open requirement it carries nothing.
      if (field === 'reason') {
        wanted = parkedAfter ? stable(requirement.reason) : ''
        was = parkedBefore ? stable(original.reason) : ''
      }
      if (wanted !== was) return `requirements[${requirement.id}].${field} is owner-authored and changed`
    }
  }
  const kept = new Set((after.requirements ?? []).map((requirement) => requirement.id))
  for (const requirement of before.requirements ?? []) {
    if (!kept.has(requirement.id)) return `requirement "${requirement.id}" was removed`
  }
  return null
}

/** A refusal the tool layer can quote as `{ok:false, code, message}`. */
export class AnalysisError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'AnalysisError'
    this.code = code
    this.details = details
  }
}

export const invalid = (message, path) => {
  throw new AnalysisError('invalid_record', path === undefined ? message : `${path}: ${message}`, path === undefined ? {} : { path })
}

/** Stable JSON: sorted keys, arrays in order, undefined dropped. */
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) out[key] = canonical(value[key])
    }
    return out
  }
  return value
}

/**
 * The trace MAPPING a requirement points at. Tasks, evidence, status and reason are
 * deliberately excluded: linking a task or proving a requirement is not a redesign, while
 * moving a requirement to another process/component/contract is.
 */
export function traceMappingOf(record) {
  return (record.trace ?? []).map((row) => ({
    requirementId: row.requirementId,
    processId: row.processId,
    componentId: row.componentId,
    contractIds: [...row.contractIds].sort(),
    dataIds: [...row.dataIds].sort(),
  }))
}

// B1 / R-BUG-2 AC-2: a service write of EXECUTION state must not move the semantic fingerprint.
// An open requirement's status (planned/unverified/proven/violated) and its proof build are
// execution state; only a closed status (deferred/withdrawn/superseded/rejected) is the owner's
// semantic decision, exactly as requirementSpecHash in analysis-normalize.mjs already treats it.
// Owner-authored content (text, acceptance, capability, source, tier, forecast, ...) stays in
// the slice, so a hand edit to it is still caught by the fingerprint.
const REQUIREMENT_EXECUTION_FIELDS = ['build', 'provenAt', 'criteriaHash', 'updatedAt']
function requirementSemanticShape(requirement) {
  if (requirement === null || typeof requirement !== 'object' || Array.isArray(requirement)) return requirement
  const parked = CLOSED_REQUIREMENT_STATUSES.has(requirement.status)
  const out = {}
  for (const [key, value] of Object.entries(requirement)) {
    if (REQUIREMENT_EXECUTION_FIELDS.includes(key) || key === 'status' || key === 'reason') continue
    out[key] = value
  }
  out.status = parked ? requirement.status : 'active'
  out.reason = parked ? (requirement.reason ?? '') : ''
  return out
}

export function semanticSlice(record) {
  const out = {}
  for (const field of SEMANTIC_FIELDS) {
    out[field] = field === 'requirements' && Array.isArray(record[field])
      ? record[field].map(requirementSemanticShape)
      : record[field]
  }
  out.traceMap = traceMappingOf(record)
  return out
}

/** The pre-B1 slice, kept only to recognise fingerprints written by earlier versions. */
function legacySemanticSlice(record) {
  const out = {}
  for (const field of SEMANTIC_FIELDS) out[field] = record[field]
  out.traceMap = traceMappingOf(record)
  return out
}

function hashOfSlice(slice) {
  return createHash('sha256').update(JSON.stringify(canonical(slice))).digest('hex')
}

/** The semantic fingerprint: trace-only and execution-only edits must not move it. */
export function fingerprintOf(record) {
  return hashOfSlice(semanticSlice(record))
}

/**
 * Versioned recognition of fingerprints written by an earlier plugin version.
 *
 * 0.1.4 normalized `data[]` without `ownerComponentId`, so its stored hash covers a record
 * where the canonical owner does not exist yet. The view below reconstructs exactly that
 * semantic shape, so a genuine old record is recognised as LEGACY instead of being called a
 * hand edit. Recognition is deterministic and version-labelled; the next successful write
 * seals the current fingerprint and records a `migrate` history entry.
 */
export const LEGACY_FINGERPRINT_VERSIONS = ['0.1.29', '0.1.4', '0.1.99']

export function legacySemanticView(record, version) {
  const copy = JSON.parse(JSON.stringify(record))
  if (version === '0.1.4') for (const row of copy.data ?? []) delete row.ownerComponentId
  // 0.1.29 added the contract register during normalization; a record written before it has
  // no register, so the semantic view must not hash the added default. Otherwise a code update
  // turns every valid record into a hand edit (fingerprint_mismatch, analysis_stale).
  if (version === '0.1.29') for (const row of copy.contracts ?? []) delete row.register
  return copy
}

/** The fingerprint an earlier version wrote: the slice before execution-state normalization. */
function legacyFingerprintOf(record, version) {
  return hashOfSlice(legacySemanticSlice(legacySemanticView(record, version)))
}

/**
 * Which fingerprint the stored document actually carries.
 * `{matches, legacy, version}`: `matches` means "written by a known version, not a hand edit".
 */
export function fingerprintStatusOf(record) {
  const stored = asString(record.fingerprint)
  if (stored === '') return { matches: false, legacy: false, version: '' }
  if (stored === fingerprintOf(record)) return { matches: true, legacy: false, version: '' }
  for (const version of LEGACY_FINGERPRINT_VERSIONS) {
    const view = legacySemanticView(record, version)
    // Both shapes are accepted: the current normalized one (a record whose test re-sealed its
    // view) and the shape earlier versions actually wrote (open requirement status in the hash).
    if (stored === fingerprintOf(view) || stored === legacyFingerprintOf(view, version)) {
      return { matches: true, legacy: true, version }
    }
  }
  return { matches: false, legacy: false, version: '' }
}
