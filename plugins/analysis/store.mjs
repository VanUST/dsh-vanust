/**
 * PURPOSE
 *   The Analysis Record store: one repo-tracked JSON document per initiative under
 *   `docs/analysis/<initiative>.json`, with compare-and-set writes, an atomic temp-file +
 *   rename, a semantic fingerprint, a completeness checker and an impact calculator. It is
 *   the only place requirement → process → component → task → evidence is stored; the
 *   taskboard stays a lifecycle ledger and the design map stays a drawing.
 *
 * INPUTS
 *   Config (all optional):
 *     dir            store directory relative to the session workspace. Default 'docs/analysis'.
 *     historyLimit   retained history entries. Default 50.
 *   The service is created by `analysis.mjs` and provided as `analysis`.
 *
 * OUTPUTS
 *   A service object: read, list, upsert, check, impact, linkTask, gate, debt. Each method takes
 *   the workspace directory first and returns a canonical JSON value. A refusal is a value
 *   `{ok:false, code, message}`, not a throw, except an invalid patch which throws an
 *   AnalysisError carrying `code: 'invalid_record'`.
 *
 * KEYWORDS
 *   analysis record, CAS, atomic rename, semantic fingerprint, completeness, trace,
 *   requirement, process, component, contract, invariant, impact, evidence debt
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing record is `{exists:false}` for a read and `analysis_required` for a gate,
 *     never an empty document silently treated as ready.
 *   - A malformed file or one that no longer matches its semantic fingerprint is refused
 *     (`malformed` / `fingerprint_mismatch`), never overwritten by a read.
 *   - A write is temp-file + rename in the same directory, so a crash cannot leave half a
 *     JSON document.
 *   - An existing record needs the `expectedRev` it read; a moved revision returns `stale`
 *     with the current revision. A new record accepts no revision or 0.
 *   - Trace-only edits (linking a task) do not change the semantic fingerprint; a requirement
 *     text/acceptance change on a ready or completed record automatically records a pending
 *     impact and reopens the record as `draft`, so the next delegation sees `analysis_stale`.
 *   - A record becomes `ready` only when the completeness checker has no errors; it becomes
 *     `completed` only when every requirement is proven with task+evidence or explicitly
 *     closed by a recorded decision (deferred/withdrawn/superseded/rejected).
 *   - `designRef` is dead data from the retired design-map v1: an existing record keeps it,
 *     and no write captures it, no check reports drift and no gate refuses on it.
 */

import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'

const LANGUAGE_RULES = JSON.parse(readFileSync(new URL('./language-rules.json', import.meta.url), 'utf8'))
const HUMAN_PARTS = ['what', 'why', 'status', 'fromYou']
const HUMAN_PLACEHOLDER = /^(?:todo|tbd|n\/a|na|—|-|\.{2,})$/i
const humanEscape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function humanExplained(text, name) {
  return new RegExp(humanEscape(name) + '\\s*(?:\\(|—|:|\\s-\\s)', 'i').test(text)
}
/**
 * The human layer {what, why, status, fromYou} is a MECHANICAL MIRROR the orchestrator writes on
 * create and close - it restates the record for the owner, it does not claim authority. It stays
 * agent-writable on purpose: only an owner basis (kind:'owner') is restricted to the owner, and
 * the mirror is not one. A hard refusal here would make the mirror vanish from an agent's writes.
 */
export function humanFieldProblem(human, cwd) {
  if (human === undefined || human === null) return { ok: false, code: 'human_required', message: 'human {what, why, status, fromYou} is required for a new or changed record' }
  if (typeof human !== 'object' || Array.isArray(human)) return { ok: false, code: 'human_invalid', message: 'human must be an object with what, why, status, fromYou' }
  const value = {}
  for (const part of HUMAN_PARTS) {
    const text = typeof human[part] === 'string' ? human[part].trim() : ''
    if (text === '' || HUMAN_PLACEHOLDER.test(text)) return { ok: false, code: 'human_placeholder', message: 'human.' + part + ' is empty or a placeholder (TODO, —, n/a)' }
    value[part] = text
  }
  const all = HUMAN_PARTS.map((part) => value[part]).join(' ')
  if (all.length > 500) return { ok: false, code: 'human_too_long', message: 'human is ' + all.length + ' characters; the limit is 500' }
  for (const rule of LANGUAGE_RULES.rules.forbiddenSubstitutes) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.term) + '(?=\\W|$)', 'i').test(all)) return { ok: false, code: 'human_jargon', message: 'human uses "' + rule.term + '"; say "' + rule.say + '"' }
  }
  for (const rule of LANGUAGE_RULES.rules.internalNames) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.name) + '(?=\\W|$)', 'i').test(all) && !humanExplained(all, rule.name)) return { ok: false, code: 'human_name_unexplained', message: 'internal name "' + rule.name + '" needs its human explanation: ' + rule.fact }
  }
  for (const id of LANGUAGE_RULES.rules.identifiersRequiringGlossaryRow) {
    if (all.includes(id) && !humanExplained(all, id)) return { ok: false, code: 'human_identifier_unglossed', message: 'identifier "' + id + '" needs a human explanation or a glossary row' }
  }
  const warnings = []
  for (const match of all.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|#)/i.test(target)) continue
    if (!existsSync(join(cwd, target))) warnings.push({ code: 'human_link_broken', target })
  }
  return { ok: true, value, warnings }
}

import { dirname, isAbsolute, join, resolve } from 'node:path'
import { criteriaHashOf } from './mirror.mjs'
import { runFingerprint } from './run-fingerprint.mjs'

/**
 * Lowercase hex sha256 of a file OR a directory tree, or null when it is absent.
 *
 * WHY A DIRECTORY IS A TREE. A case names a public component as a directory (CT-SURFACE), so a
 * drift check that read the path as a file got null and called every freshly measured run stale:
 * the close refused "measures bytes that changed before this close" for a run made seconds
 * earlier. The rule belongs to the case library (`test-cases/lib/schema.mjs` `fileHash`); this is
 * its copy and the algorithm is identical - each regular file's relative path and the sha256 of
 * its bytes in sorted order, an empty directory hashing as the empty tree, no timestamps and no
 * filesystem order.
 */
function surfaceHashOf(cwd, path) {
  const full = resolve(cwd, path)
  try {
    if (statSync(full).isDirectory()) return directoryHashOf(full)
    return createHash('sha256').update(readFileSync(full)).digest('hex')
  } catch {
    return null
  }
}

/** sha256 of one directory: `relpath\\0filehash\\n` per file, sorted; subdirectories recurse. */
function directoryHashOf(dir, prefix = '') {
  const hash = createHash('sha256')
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name)
    const rel = prefix === '' ? name : `${prefix}/${name}`
    let stat
    try { stat = statSync(full) } catch { continue }
    if (stat.isDirectory()) hash.update(`${rel}/\0${directoryHashOf(full, rel)}\n`)
    else if (stat.isFile()) hash.update(`${rel}\0${createHash('sha256').update(readFileSync(full)).digest('hex')}\n`)
  }
  return hash.digest('hex')
}

export const SCHEMA_VERSION = 1
export const RECORD_STATUSES = ['draft', 'ready', 'completed']
export const CHANGE_CLASSES = ['L0', 'L1', 'L2']
export const REQUIREMENT_KINDS = ['BR', 'FR', 'NFR']
/** The one threshold of the evidence debt: the delegation gate reads it from `debt()`. */
export const DEBT_THRESHOLD = 10
/**
 * How many traced tasks one requirement may carry before it is a shelf, not a capability
 * (OV-5): the delegation gate refuses a NEW task above this number, so new statements do not
 * sink into one abstract requirement. The count comes from the record's trace.
 */
export const REQUIREMENT_TASK_LIMIT = 10
export const REQUIREMENT_STATUSES = ['unverified', 'planned', 'proven', 'violated', 'deferred', 'withdrawn', 'superseded', 'rejected']
/** ONE NUMBER: how long a planned requirement may stay motionless before auto-archive. */
export const REQUIREMENT_ARCHIVE_DAYS = 30
/** The append-only clarity journal: observations, never a status or a proof. */
export const CLARITY_JOURNAL = 'state/clarity.ndjson'
export const TRACE_STATUSES = ['planned', 'in_progress', 'proven', 'deferred', 'rejected']
export const CONTRACT_CHANGES = ['none', 'additive', 'breaking']
/** The requirement's weight: only the owner may park a must. */
export const REQUIREMENT_TIERS = ['must', 'normal', 'backlog']
/** The default deferral the owner's decision grants, in days (ARCH-STATUS-1). */
export const DEFERRAL_DAYS = 14
/** The legacy word `planned` reads as `unverified`: same meaning, old bytes. */
const OPEN_REQUIREMENT_STATUSES = new Set(['unverified', 'planned'])
/** Statuses that end a requirement's obligation; they are not work and not debt. */
const CLOSED_REQUIREMENT_STATUSES = new Set(['deferred', 'withdrawn', 'superseded', 'rejected'])

/**
 * The trace status that matches a requirement status. The two vocabularies overlap only partly:
 * the trace has no unverified/violated, and the requirement has no in_progress. A proven,
 * deferred or rejected requirement keeps its name; every other open status reads `planned`, and a
 * closed record that the trace cannot spell (withdrawn/superseded) reads `rejected`.
 */
export function traceStatusForRequirement(status) {
  if (status === 'proven' || status === 'deferred' || status === 'rejected') return status
  if (CLOSED_REQUIREMENT_STATUSES.has(status)) return 'rejected'
  return 'planned'
}
/** Case statuses that may still give evidence; every other status is retired or quarantined. */
const ACTIVE_CASE_STATUSES = new Set(['active', 'verified'])
const EVIDENCE_KEYS = ['build', 'caseId', 'coveredCriterionIds', 'exitCode', 'finishedAt', 'runId']

/**
 * Semantic content limits. They are enforced on WRITE and never repaired by truncation: an
 * over-limit value is refused with `limit_exceeded` carrying path/max/actual, so a successful
 * write cannot silently lose bytes and a UTF-16 slice can never split a surrogate pair.
 */
export const LIMITS = Object.freeze({
  title: 200,
  requestedSolution: 8000,
  outcomeText: 4000,
  successMetrics: 20,
  processName: 200,
  processActors: 20,
  processSteps: 50,
  requirementText: 4000,
  acceptance: 30,
  capability: 400,
  newRequirementWhy: 1000,
  reason: 1000,
  name: 200,
  responsibility: 1000,
  owner: 120,
  ownerComponentId: 200,
  description: 1000,
  invariantText: 2000,
  invariantScope: 400,
  decision: 2000,
  rationale: 2000,
  alternatives: 10,
  question: 2000,
  answer: 2000,
  sizingReasons: 20,
  taskRole: 80,
  evidence: 20,
  goalId: 120,
  goalHistory: 50,
})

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
const OBJECT_PATCHES = new Set(['businessOutcome', 'process', 'architecture', 'sizing', 'designRef'])
/** The only fields a patch may carry. Trace is edited explicitly, never inferred. */
export const PATCHABLE = new Set([
  ...SEMANTIC_FIELDS,
  'trace',
])

/**
 * The requirement fields an AGENT may name in a patch (CT-WRITE, ARCH-WRITE-1). Execution state is
 * the requirement's status; everything else - text, criteria, the basis, the plan edges - is the
 * owner's words and the agent never authors it.
 */
export const AGENT_REQUIREMENT_KEYS = ['id', 'status']

/**
 * The first field of a patch the owner alone may write, as a JSON path, or null.
 *
 * Trace (and the evidence under its tasks) is execution state and allowed whole: its rows carry the
 * requirement link, the process and component mapping and the measured runs. Proof runs are an
 * INPUT to the write, not a patch field, so they never reach this check.
 */
function ownerFieldIn(patch, { reReady = false } = {}) {
  for (const key of Object.keys(patch)) {
    if (key === 'trace') continue
    if (key === 'status' && reReady) continue
    if (key !== 'requirements') return key
    const rows = Array.isArray(patch.requirements) ? patch.requirements : []
    for (let at = 0; at < rows.length; at += 1) {
      if (!plainObject(rows[at])) continue
      for (const field of Object.keys(rows[at])) {
        // E-W2a: the delta's control field names a revision, not content; the mask judges the
        // fields the delta would write.
        if (field === 'expectedRev') continue
        if (!AGENT_REQUIREMENT_KEYS.includes(field)) return `requirements[${at}].${field}`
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
function agentReReadyRefusal(current, status, resolveImpacts) {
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
function ownerAuthorshipMoved(before, after) {
  // canonical() returns a re-ordered COPY, so two equal objects are never the same reference:
  // the comparison has to be over its stable JSON text.
  const stable = (value) => JSON.stringify(canonical(value))
  for (const key of SEMANTIC_FIELDS) {
    if (key === 'requirements' || key === 'status') continue
    if (stable(before[key]) !== stable(after[key])) return `${key} is owner-authored and changed`
  }
  const previous = requirementMap(before.requirements ?? [])
  for (const requirement of after.requirements ?? []) {
    const original = previous.get(requirement.id)
    if (original === undefined) return `requirement "${requirement.id}" is a new owner-authored requirement`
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

const invalid = (message, path) => {
  throw new AnalysisError('invalid_record', path === undefined ? message : `${path}: ${message}`, path === undefined ? {} : { path })
}

/** Stable JSON: sorted keys, arrays in order, undefined dropped. */
function canonical(value) {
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
function traceMappingOf(record) {
  return (record.trace ?? []).map((row) => ({
    requirementId: row.requirementId,
    processId: row.processId,
    componentId: row.componentId,
    contractIds: [...row.contractIds].sort(),
    dataIds: [...row.dataIds].sort(),
  }))
}

function semanticSlice(record) {
  const out = {}
  for (const field of SEMANTIC_FIELDS) out[field] = record[field]
  out.traceMap = traceMappingOf(record)
  return out
}

/** The semantic fingerprint: trace-only edits must not move it. */
export function fingerprintOf(record) {
  return createHash('sha256').update(JSON.stringify(canonical(semanticSlice(record)))).digest('hex')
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
export const LEGACY_FINGERPRINT_VERSIONS = ['0.1.29', '0.1.4']

function legacySemanticView(record, version) {
  const copy = JSON.parse(JSON.stringify(record))
  if (version === '0.1.4') for (const row of copy.data ?? []) delete row.ownerComponentId
  // 0.1.29 added the contract register during normalization; a record written before it has
  // no register, so the semantic view must not hash the added default. Otherwise a code update
  // turns every valid record into a hand edit (fingerprint_mismatch, analysis_stale).
  if (version === '0.1.29') for (const row of copy.contracts ?? []) delete row.register
  return copy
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
    if (stored === fingerprintOf(legacySemanticView(record, version))) return { matches: true, legacy: true, version }
  }
  return { matches: false, legacy: false, version: '' }
}

/** Legacy `components[].owns` with more than one owner and no canonical owner. */
function ambiguousOwnershipOf(record) {
  return record.data.some((data) => (data.ownerComponentId ?? '') === ''
    && record.architecture.components.filter((component) => component.owns.includes(data.id)).length > 1)
}

function requirementSpecHash(requirement) {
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

const asString = (value) => (typeof value === 'string' ? value.trim() : '')
const asStringArray = (value) => {
  if (typeof value === 'string') return value.trim() === '' ? [] : [value.trim()]
  if (!Array.isArray(value)) return []
  return value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim())
}
const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
function objectAt(value, path) {
  if (!plainObject(value)) invalid('must be an object', path)
  return value
}
function arrayAt(value, path, fallback = []) {
  if (value === undefined) return fallback
  if (!Array.isArray(value)) invalid('must be an array', path)
  return value
}
function uniqueIds(rows, path) {
  const seen = new Set()
  for (let at = 0; at < rows.length; at += 1) {
    const id = asString(rows[at]?.id)
    if (id === '') invalid('needs a non-empty id', `${path}[${at}]`)
    if (seen.has(id)) invalid(`duplicate id "${id}"`, `${path}[${at}]`)
    seen.add(id)
  }
  return seen
}

function normalizeBusinessOutcome(value) {
  const raw = value === undefined ? {} : objectAt(value, 'businessOutcome')
  return {
    problem: asString(raw.problem),
    outcome: asString(raw.outcome),
    successMetrics: asStringArray(raw.successMetrics),
  }
}

function normalizeProcessList(value, path) {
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

function normalizeRequirements(value) {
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
 * CT-AUTHORITY: the kinds of basis a requirement may carry. A record without one is a legacy read.
 *
 * `owner` is the owner's own words and nobody else can mint them: the quote, the hash over its
 * bytes and the moment it was captured. A record written before this kind existed (message,
 * document, proposal) keeps reading; only the owner basis is verified without a file or a history.
 */
export const AUTHORITY_KINDS = ['owner', 'message', 'document', 'proposal']

/**
 * CT-AUTHORITY: the keys of a basis, in ONE list.
 *
 * WHY IT IS SHARED. The strict write schema and `normalizeSource` used to name these keys
 * separately, and the schema's list stayed at the legacy pair while the normalizer already read
 * `kind`/`document`: a document basis was refused as `unknown_key` on the only public write path
 * although the reader understood it. The writer and the reader now read the same list.
 */
export const AUTHORITY_SOURCE_KEYS = ['by', 'quote', 'kind', 'quoteHash', 'capturedAt', 'specHash', 'message', 'document', 'approval']
export const AUTHORITY_MESSAGE_KEYS = ['sessionId', 'messageId']
export const AUTHORITY_DOCUMENT_KEYS = ['path', 'sha256', 'section']
export const AUTHORITY_APPROVAL_KEYS = ['message', 'specHash']
/**
 * CT-AUTHORITY (ARCH-AUTH-2): an owner basis names the quote and nothing else. A path, a span, a
 * message id or a document version in it would be a fact this record cannot check from the quote
 * bytes, so those keys are refused INSIDE an owner basis rather than stored beside the quote.
 */
export const AUTHORITY_OWNER_KEYS = ['kind', 'by', 'quote', 'quoteHash', 'capturedAt']
const AUTHORITY_OWNER_FOREIGN_KEYS = ['specHash', 'message', 'document', 'approval']

/** The hash an owner basis carries: sha256 over the stored quote bytes, UTF-8. */
export const quoteHashOf = (quote) => createHash('sha256').update(String(quote ?? ''), 'utf8').digest('hex')

/**
 * The exact text and working criteria one basis approves (CT-AUTHORITY). A basis is tied to these
 * bytes: a later edit that brings no new source no longer matches, which is what keeps an old
 * quote from turning into an approval.
 */
export function requirementBasisHash(requirement) {
  const criteria = criteriaOf(requirement).map((criterion) => ({ id: criterion.id, text: criterion.text }))
  return createHash('sha256').update(JSON.stringify({ text: asString(requirement?.text), criteria }), 'utf8').digest('hex')
}

/**
 * Does this requirement carry a basis the record can ACT on? (CT-AUTHORITY)
 *
 * The source says what the owner pointed at, never who the record claims wrote it: `message` is
 * an owner message, `document` is an owner message that named a versioned section, `proposal`
 * is the agent's text with the owner's separate approval. A source without `kind` is a legacy
 * read: it keeps its quote and its unknown authorship, and it is not an approval.
 *
 * The document is checked here, from its bytes: the section must still be in the file AND the
 * file must still hash to the recorded version. A message is checked by the adapter
 * (`resolveMessage`), because only the harness history can say the message exists; without that
 * adapter a message is unresolvable, so the basis reads as a proposal - the fallback the review
 * fixed for this composition.
 *
 * @returns `{kind, approved, code?, message?, document?}`; `approved` is true only when the
 *   basis was verified against the exact text and criteria.
 */
export function authorityOf(requirement, options = {}) {
  const source = plainObject(requirement?.source) ? requirement.source : null
  if (source === null) return { kind: null, approved: false, code: 'authority_missing' }
  const kind = asString(source.kind)
  if (!AUTHORITY_KINDS.includes(kind)) return { kind: null, approved: false, code: 'authority_unknown' }
  // THE OWNER BASIS IS VERIFIED FROM ITS OWN BYTES (ARCH-AUTH-2). The hash is RECOMPUTED over the
  // stored quote, never trusted as stored: one changed byte is a different basis, and a caller that
  // reuses the old hash gets authority_quote_changed instead of an approval. No file, message or
  // document is read - the quote is the whole basis.
  if (kind === 'owner') {
    const quote = asString(source.quote)
    const quoteHash = asString(source.quoteHash)
    if (quote === '' || quoteHash === '') return { kind, approved: false, code: 'authority_owner_missing' }
    if (quoteHashOf(quote) !== quoteHash) return { kind, approved: false, code: 'authority_quote_changed' }
    return { kind, approved: true, quote, quoteHash }
  }
  const current = requirementBasisHash(requirement)
  const bound = asString(source.specHash) === current
  const resolveMessage = typeof options.resolveMessage === 'function' ? options.resolveMessage : () => false
  const messageOf = (value) => (plainObject(value) ? { sessionId: asString(value.sessionId), messageId: asString(value.messageId) } : null)
  if (kind === 'message') {
    const message = messageOf(source.message)
    if (message === null || message.sessionId === '' || message.messageId === '') return { kind, approved: false, code: 'authority_message_missing' }
    if (!bound) return { kind, approved: false, code: 'authority_text_changed' }
    return resolveMessage(requirement, message) === true
      ? { kind, approved: true, message }
      : { kind, approved: false, code: 'authority_message_unresolved' }
  }
  if (kind === 'document') {
    const document = plainObject(source.document)
      ? { path: asString(source.document.path), sha256: asString(source.document.sha256), section: asString(source.document.section) }
      : null
    if (document === null || document.path === '' || document.sha256 === '' || document.section === '') {
      return { kind, approved: false, code: 'authority_document_missing' }
    }
    if (!bound) return { kind, approved: false, code: 'authority_text_changed' }
    let bytes
    try {
      bytes = readFileSync(resolve(options.cwd ?? process.cwd(), document.path))
    } catch {
      return { kind, approved: false, code: 'authority_document_missing' }
    }
    if (createHash('sha256').update(bytes).digest('hex') !== document.sha256) return { kind, approved: false, code: 'authority_document_version' }
    if (!bytes.toString('utf8').includes(document.section)) return { kind, approved: false, code: 'authority_document_section' }
    return { kind, approved: true, document }
  }
  // A PROPOSAL IS THE AGENT'S TEXT. Only the owner's separate approval, bound to the same text and
  // criteria and resolvable in the history, makes it an approval; its message stays the agent's.
  const approval = plainObject(source.approval) ? source.approval : null
  if (approval === null || asString(approval.specHash) !== current) return { kind, approved: false, code: 'authority_approval_required' }
  const message = messageOf(approval.message)
  if (message === null || message.sessionId === '' || message.messageId === '') return { kind, approved: false, code: 'authority_approval_required' }
  return resolveMessage(requirement, message) === true
    ? { kind, approved: true, message }
    : { kind, approved: false, code: 'authority_message_unresolved' }
}

/**
 * The SHAPE of a requirement's basis, for the read path.
 *
 * authorityOf answers the proof-time question: is the basis verified against the document bytes and
 * the message history? This answers only whether a basis is NAMED and complete enough to be
 * checked. A requirement without one is flagged when the record is written and read, so the gap is
 * visible before a run instead of arriving as authority_missing when the proof is rejected.
 *
 * @returns {kind, code} - code is null when the shape is complete; the codes are the same words
 *   authorityOf returns, so a reader can act on either.
 */
export function basisShapeOf(requirement) {
  const source = plainObject(requirement?.source) ? requirement.source : null
  const kind = asString(source?.kind)
  if (!AUTHORITY_KINDS.includes(kind)) return { kind: null, code: 'authority_missing' }
  if (kind === 'owner') {
    const quote = asString(source.quote)
    const quoteHash = asString(source.quoteHash)
    if (quote === '' || quoteHash === '') return { kind, code: 'authority_owner_missing' }
    // The read path checks the hash too: a record read back after a hand edit names the changed
    // quote instead of staying silently usable until a proof is refused.
    if (quoteHashOf(quote) !== quoteHash) return { kind, code: 'authority_quote_changed' }
    return { kind, code: null }
  }
  if (kind === 'document') {
    const document = plainObject(source.document) ? source.document : null
    if (document === null || asString(document.path) === '' || asString(document.sha256) === '' || asString(document.section) === '') {
      return { kind, code: 'authority_document_missing' }
    }
    return { kind, code: null }
  }
  if (kind === 'message') {
    const message = plainObject(source.message) ? source.message : null
    if (message === null || asString(message.sessionId) === '' || asString(message.messageId) === '') return { kind, code: 'authority_message_missing' }
    return { kind, code: null }
  }
  const approval = plainObject(source.approval) ? source.approval : null
  const approvalMessage = plainObject(approval?.message) ? approval.message : null
  if (approval === null || approvalMessage === null || asString(approvalMessage.sessionId) === '' || asString(approvalMessage.messageId) === '') {
    return { kind, code: 'authority_approval_required' }
  }
  return { kind, code: null }
}

/**
 * Bind a NEW or EDITED requirement's basis to the text it now carries. A message or document
 * basis stores the spec hash its approval applies to; a basis that already carries one is left
 * alone, so an edit that reuses the old source stops matching instead of silently inheriting it.
 */
function bindAuthority(requirement) {
  const source = plainObject(requirement?.source) ? requirement.source : null
  if (source === null) return requirement
  const kind = asString(source.kind)
  if (kind !== 'message' && kind !== 'document') return requirement
  if (asString(source.specHash) !== '') return requirement
  return { ...requirement, source: { ...source, specHash: requirementBasisHash(requirement) } }
}

/**
 * CT-AUTHORITY (ARCH-AUTH-2): mint an owner basis from a human-origin submission.
 *
 * The hash is never taken from the caller: it is computed here over the quote bytes that will be
 * stored. A caller that sends a hash of DIFFERENT bytes is refused rather than corrected - that is
 * the one-byte tamper, and silently rehashing it would make the field decorative. Nothing outside
 * the quote is part of the basis, so a path, a message id or a document version is refused too.
 */
function mintOwnerBasis(source, path, now) {
  const quote = asString(source.quote)
  if (quote === '') return { ok: false, code: 'authority_quote_required', message: `${path}.quote: an owner basis needs the owner's verbatim quote; the quote is empty` }
  for (const foreign of AUTHORITY_OWNER_FOREIGN_KEYS) {
    if (source[foreign] !== undefined && source[foreign] !== null) {
      return { ok: false, code: 'authority_source_foreign', message: `${path}.${foreign}: an owner basis is the owner's quote alone; ${foreign} cannot be part of it` }
    }
  }
  const actual = quoteHashOf(quote)
  const claimed = asString(source.quoteHash)
  if (claimed !== '' && claimed !== actual) {
    return { ok: false, code: 'authority_quote_hash_mismatch', message: `${path}.quoteHash: the recorded hash does not describe the stored quote bytes (sha256 over the quote is ${actual}); nothing was written` }
  }
  return { ok: true, source: { kind: 'owner', by: 'owner', quote, quoteHash: actual, capturedAt: asString(source.capturedAt) || now } }
}

/**
 * The agent's version of the same payload: the words are kept as a proposal, the draft flag is
 * forced, and the owner's capture time and hash are dropped - an agent did not capture anything.
 */
function ownerProposalOf(source) {
  const quote = asString(source.quote)
  return { kind: 'proposal', by: 'agent', ...(quote === '' ? {} : { quote }) }
}

function normalizeCriteria(value, path) {
  if (value === undefined || value === null) return undefined
  const rows = arrayAt(value, path).map((entry, at) => {
    const raw = objectAt(entry, `${path}[${at}]`)
    const id = asString(raw.id)
    const text = asString(raw.text)
    if (id === '' && text === '') invalid('needs an id or a text', `${path}[${at}]`)
    return { id: id || `AC-${at + 1}`, text }
  })
  uniqueIds(rows, path)
  return rows
}

/** One nested authority object, with only its known string fields, or undefined. */
function normalizeBasisObject(value, path, keys) {
  if (value === undefined || value === null) return undefined
  const raw = objectAt(value, path)
  const row = {}
  for (const key of keys) {
    const text = asString(raw[key])
    if (text !== '') row[key] = text
  }
  return Object.keys(row).length === 0 ? undefined : row
}

/**
 * CT-AUTHORITY: the basis beside the legacy quote. A record written before `kind` existed keeps
 * exactly its old shape; a new basis names one of the kinds and the reference that kind carries.
 */
function normalizeSource(value, path) {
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

function normalizeBuild(value, path) {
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
function normalizeEvidenceEntry(value, path) {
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

function normalizeArchitecture(value) {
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

function normalizeData(value) {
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

function normalizeContracts(value) {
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

function normalizeInvariants(value) {
  const rows = arrayAt(value, 'invariants').map((entry, at) => {
    const raw = objectAt(entry, `invariants[${at}]`)
    const id = asString(raw.id)
    if (id === '') invalid('needs an id', `invariants[${at}]`)
    return { id, text: asString(raw.text), scope: asString(raw.scope) }
  })
  uniqueIds(rows, 'invariants')
  return rows
}

function normalizeDecisions(value) {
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
    }
  })
  uniqueIds(rows, 'decisions')
  return rows
}

function normalizeOpenQuestions(value) {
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

function normalizeSizing(value) {
  const raw = value === undefined ? {} : objectAt(value, 'sizing')
  const klass = raw.class === undefined || raw.class === null ? '' : asString(raw.class)
  if (klass !== '' && !CHANGE_CLASSES.includes(klass)) invalid(`class must be one of ${CHANGE_CLASSES.join(', ')}`, 'sizing.class')
  return { class: klass, reasons: asStringArray(raw.reasons) }
}

function normalizeDesignRef(value) {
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

function normalizeTrace(value) {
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

function normalizeImpacts(value) {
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
export const TOP_LEVEL_KEYS = new Set([
  'schemaVersion', 'id', 'rev', 'status', 'createdAt', 'updatedAt', 'updatedBy',
  'title', 'requestedSolution', 'businessOutcome', 'process', 'requirements',
  'architecture', 'data', 'contracts', 'invariants', 'decisions', 'openQuestions',
  'sizing', 'designRef', 'goalId', 'goalHistory', 'trace', 'pendingImpacts',
  'fingerprint', 'history', 'human',
])

/**
 * PURPOSE
 *   Validate a normalized record: every finding in one pass, ok when none is an error.
 * INPUTS
 *   raw - the record to validate; options - allowAmbiguousOwnership/requireContent/enforceLimits/tolerateUnknownKeys.
 * OUTPUTS
 *   {ok, findings} - findings carry code, severity, path and message.
 * KEYWORDS
 *   validation, findings, strict, record
 */
export function validateStrict(raw, options = {}) {
  const findings = []
  const add = (code, path, message, extra) => findings.push({ code, path, message, severity: 'error', ...(extra === undefined ? {} : extra) })
  // E-W1 / E-D8: A READER TOLERATES WHAT A NEWER WRITER ADDED. With this option an unknown key is
  // a named WARNING, so a record written by a newer shape stays readable by an older reader (the
  // quoteHash crash: a newer plugin wrote it, an older one could not read the record at all). The
  // option is never passed on a WRITE: every write keeps the strict refusal below.
  const tolerant = options.tolerateUnknownKeys === true
  const unknownKey = (path, key, label) => {
    if (tolerant) {
      findings.push({ code: 'unknown_key', path, message: `${label} "${key}" was written by a newer shape; this reader ignores it and keeps the record readable`, severity: 'warning', key })
      return
    }
    add('unknown_key', path, `${label} "${key}"`)
  }
  if (!plainObject(raw)) {
    add('invalid_type', '', 'the record must be a JSON object')
    return { ok: false, findings }
  }
  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.has(key)) unknownKey(key, key, 'unknown top-level key')
  }
  const keys = (value, path, allowed) => {
    if (!plainObject(value)) {
      add('invalid_type', path, 'must be an object')
      return null
    }
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) unknownKey(path === '' ? key : `${path}.${key}`, key, 'unknown key')
    }
    return value
  }
  const object = (parent, key, path) => {
    const value = parent[key]
    if (value === undefined || value === null) return null
    if (!plainObject(value)) {
      add('invalid_type', path, 'must be an object')
      return null
    }
    return value
  }
  const list = (parent, key, path) => {
    const value = parent[key]
    if (value === undefined) return []
    if (!Array.isArray(value)) {
      add('invalid_type', path, 'must be an array')
      return []
    }
    return value
  }
  const enforcing = options.enforceLimits !== false
  const string = (parent, key, path, required = false, max = 0) => {
    const value = parent[key]
    if (value === undefined) {
      if (required && options.requireContent !== false) add('missing_field', path, 'is required')
      return ''
    }
    if (typeof value !== 'string') {
      add('invalid_type', path, 'must be a string')
      return ''
    }
    const text = value.trim()
    if (text === '' && required && options.requireContent !== false) add('missing_field', path, 'must not be empty')
    if (max > 0 && enforcing && text.length > max) {
      add('limit_exceeded', path, `must be at most ${max} UTF-16 code units (got ${text.length})`, { max, actual: text.length })
    }
    return text
  }
  const strings = (parent, key, path, max = 0) => {
    const value = parent[key]
    if (value === undefined) return []
    if (!Array.isArray(value)) {
      add('invalid_type', path, 'must be an array of strings')
      return []
    }
    for (let at = 0; at < value.length; at += 1) {
      if (typeof value[at] !== 'string') add('invalid_type', `${path}[${at}]`, 'must be a string')
    }
    if (max > 0 && enforcing && value.length > max) {
      add('limit_exceeded', path, `must have at most ${max} items (got ${value.length})`, { max, actual: value.length })
    }
    return value.filter((entry) => typeof entry === 'string')
  }
  const unique = (rows, path) => {
    const seen = new Set()
    for (let at = 0; at < rows.length; at += 1) {
      // Ids are compared AFTER the same trim the normalizer applies, so " REQ-1 " and
      // "REQ-1" are the duplicate they become on write, reported in this same response.
      const id = typeof rows[at]?.id === 'string' ? rows[at].id.trim() : ''
      if (id === '') continue
      if (seen.has(id)) add('duplicate_id', `${path}[${at}].id`, `duplicate id "${id}"`)
      seen.add(id)
    }
    return seen
  }

  // title and requestedSolution are semantic content too: same limit rule, same refusal.
  string(raw, 'title', 'title', false, LIMITS.title)
  string(raw, 'requestedSolution', 'requestedSolution', false, LIMITS.requestedSolution)
  const status = raw.status === undefined ? 'draft' : string(raw, 'status', 'status')
  if (!RECORD_STATUSES.includes(status)) add('invalid_enum', 'status', `status must be one of ${RECORD_STATUSES.join(', ')}`)
  if (raw.id !== undefined && string(raw, 'id', 'id') === '') add('missing_field', 'id', 'must not be empty')

  // businessOutcome
  const business = object(raw, 'businessOutcome', 'businessOutcome')
  if (business !== null) {
    keys(business, 'businessOutcome', ['problem', 'outcome', 'successMetrics'])
    string(business, 'problem', 'businessOutcome.problem', false, LIMITS.outcomeText)
    string(business, 'outcome', 'businessOutcome.outcome', false, LIMITS.outcomeText)
    strings(business, 'successMetrics', 'businessOutcome.successMetrics', LIMITS.successMetrics)
  }

  // process {current,target}
  const process = object(raw, 'process', 'process')
  const processIds = new Set()
  if (process !== null) {
    keys(process, 'process', ['current', 'target'])
    for (const section of ['current', 'target']) {
      const rows = list(process, section, `process.${section}`)
      for (let at = 0; at < rows.length; at += 1) {
        const path = `process.${section}[${at}]`
        const item = keys(rows[at], path, ['id', 'name', 'actors', 'steps'])
        if (item === null) continue
        const id = string(item, 'id', `${path}.id`, true)
        if (id !== '') {
          if (processIds.has(id)) add('duplicate_id', `${path}.id`, `duplicate process id "${id}" across process.current/process.target`)
          processIds.add(id)
        }
        string(item, 'name', `${path}.name`, true, LIMITS.processName)
        strings(item, 'actors', `${path}.actors`, LIMITS.processActors)
        strings(item, 'steps', `${path}.steps`, LIMITS.processSteps)
      }
    }
  }

  // requirements
  const requirementIds = new Set()
  const requirements = list(raw, 'requirements', 'requirements')
  for (let at = 0; at < requirements.length; at += 1) {
    const path = `requirements[${at}]`
    // E-W2a: `expectedRev` is a delta's CONTROL field (the record revision the row was read at),
    // accepted here so a one-field delta passes validation, and never stored: mergePatchByIds strips
    // it after the compare-and-set.
    const item = keys(requirements[at], path, ['id', 'kind', 'text', 'acceptance', 'status', 'capability', 'newRequirementWhy', 'reason', 'tier', 'source', 'expiresAt', 'ownerQuote', 'ownerReview', 'by', 'build', 'provenAt', 'criteriaHash', 'criteria', 'draft', 'archivedAt', 'archiveReason', 'updatedAt', 'expectedRev'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') requirementIds.add(id)
    const kind = string(item, 'kind', `${path}.kind`, true).toUpperCase()
    if (kind !== '' && !REQUIREMENT_KINDS.includes(kind)) add('invalid_enum', `${path}.kind`, `kind must be one of ${REQUIREMENT_KINDS.join(', ')}`)
    string(item, 'text', `${path}.text`, false, LIMITS.requirementText)
    strings(item, 'acceptance', `${path}.acceptance`, LIMITS.acceptance)
    string(item, 'capability', `${path}.capability`, false, LIMITS.capability)
    string(item, 'newRequirementWhy', `${path}.newRequirementWhy`, false, LIMITS.newRequirementWhy)
    const reqStatus = item.status === undefined ? 'unverified' : string(item, 'status', `${path}.status`)
    if (!REQUIREMENT_STATUSES.includes(reqStatus)) add('invalid_enum', `${path}.status`, `status must be one of ${REQUIREMENT_STATUSES.join(', ')}`)
    string(item, 'reason', `${path}.reason`, false, LIMITS.reason)
    const tier = string(item, 'tier', `${path}.tier`)
    if (tier !== '' && !REQUIREMENT_TIERS.includes(tier)) add('invalid_enum', `${path}.tier`, `tier must be one of ${REQUIREMENT_TIERS.join(', ')}`)
    string(item, 'expiresAt', `${path}.expiresAt`)
    string(item, 'ownerQuote', `${path}.ownerQuote`, false, LIMITS.reason)
    string(item, 'by', `${path}.by`)
    if (item.expectedRev !== undefined && !Number.isSafeInteger(item.expectedRev)) {
      add('invalid_type', `${path}.expectedRev`, 'must be an integer revision: the rev the delta was read at')
    }
    string(item, 'provenAt', `${path}.provenAt`)
    string(item, 'criteriaHash', `${path}.criteriaHash`)
    if (item.ownerReview !== undefined && typeof item.ownerReview !== 'boolean') add('invalid_type', `${path}.ownerReview`, 'must be a boolean')
    const source = object(item, 'source', `${path}.source`)
    if (source !== null) {
      keys(source, `${path}.source`, AUTHORITY_SOURCE_KEYS)
      // The legacy pair stays optional here: a source written before CT-AUTHORITY carries both,
      // and a new basis names its kind instead of claiming an author in `by`.
      const by = string(source, 'by', `${path}.source.by`)
      if (by !== '' && by !== 'owner' && by !== 'agent') add('invalid_enum', `${path}.source.by`, "source.by must be 'owner' or 'agent'")
      const quote = string(source, 'quote', `${path}.source.quote`, false, LIMITS.reason)
      const kind = string(source, 'kind', `${path}.source.kind`)
      if (kind !== '' && !AUTHORITY_KINDS.includes(kind)) add('invalid_enum', `${path}.source.kind`, `source.kind must be one of ${AUTHORITY_KINDS.join(', ')}`)
      const quoteHash = string(source, 'quoteHash', `${path}.source.quoteHash`)
      string(source, 'capturedAt', `${path}.source.capturedAt`)
      string(source, 'specHash', `${path}.source.specHash`)
      const basisMessage = (value, at) => {
        if (value === null) return
        keys(value, at, AUTHORITY_MESSAGE_KEYS)
        string(value, 'sessionId', `${at}.sessionId`)
        string(value, 'messageId', `${at}.messageId`)
      }
      basisMessage(object(source, 'message', `${path}.source.message`), `${path}.source.message`)
      const document = object(source, 'document', `${path}.source.document`)
      if (document !== null) {
        keys(document, `${path}.source.document`, AUTHORITY_DOCUMENT_KEYS)
        string(document, 'path', `${path}.source.document.path`)
        string(document, 'sha256', `${path}.source.document.sha256`)
        string(document, 'section', `${path}.source.document.section`)
      }
      const approval = object(source, 'approval', `${path}.source.approval`)
      if (approval !== null) {
        keys(approval, `${path}.source.approval`, AUTHORITY_APPROVAL_KEYS)
        string(approval, 'specHash', `${path}.source.approval.specHash`)
        basisMessage(object(approval, 'message', `${path}.source.approval.message`), `${path}.source.approval.message`)
      }
      // CT-AUTHORITY (ARCH-AUTH-2): the owner basis is the quote, its hash and the capture moment.
      // A reference to a path, a message or a document INSIDE it is the defect this kind exists to
      // close, so it is refused here as an unknown key rather than stored beside the owner's words.
      if (kind === 'owner') {
        if (by !== 'owner') add('invalid_enum', `${path}.source.by`, "an owner basis is written by the owner: source.by must be 'owner'")
        if (quote === '') add('missing_field', `${path}.source.quote`, "an owner basis needs the owner's verbatim quote")
        if (quoteHash === '') add('missing_field', `${path}.source.quoteHash`, 'an owner basis needs quoteHash, the sha256 of the stored quote bytes')
        for (const foreign of AUTHORITY_OWNER_FOREIGN_KEYS) {
          if (source[foreign] !== undefined) add('unknown_key', `${path}.source.${foreign}`, `an owner basis is the owner's quote alone; ${foreign} cannot be part of it`)
        }
      } else if (source.quoteHash !== undefined || source.capturedAt !== undefined) {
        add('unknown_key', `${path}.source.quoteHash`, `quoteHash and capturedAt belong to the owner basis; this source names kind "${kind}"`)
      }
    }
    const build = object(item, 'build', `${path}.build`)
    if (build !== null) {
      keys(build, `${path}.build`, ['kind', 'hash'])
      const buildKind = string(build, 'kind', `${path}.build.kind`, true)
      if (buildKind !== '' && buildKind !== 'tree' && buildKind !== 'build') add('invalid_enum', `${path}.build.kind`, "build.kind must be 'tree' or 'build'")
      const buildHash = string(build, 'hash', `${path}.build.hash`, true)
      if (buildHash === '') add('missing_field', `${path}.build.hash`, 'must name the bytes the run checked')
    }
    if (item.criteria !== undefined) {
      const criteria = list(item, 'criteria', `${path}.criteria`)
      for (let criterionAt = 0; criterionAt < criteria.length; criterionAt += 1) {
        const criterionPath = `${path}.criteria[${criterionAt}]`
        const criterion = keys(criteria[criterionAt], criterionPath, ['id', 'text'])
        if (criterion === null) continue
        string(criterion, 'id', `${criterionPath}.id`)
        string(criterion, 'text', `${criterionPath}.text`)
      }
      unique(criteria, `${path}.criteria`)
    }
  }
  unique(requirements, 'requirements')

  // architecture components
  const componentIds = new Set()
  const components = []
  const architecture = object(raw, 'architecture', 'architecture')
  if (architecture !== null) {
    keys(architecture, 'architecture', ['contractImpact', 'components'])
    const impact = architecture.contractImpact === undefined ? '' : string(architecture, 'contractImpact', 'architecture.contractImpact')
    if (impact !== '' && !CONTRACT_CHANGES.includes(impact)) add('invalid_enum', 'architecture.contractImpact', `contractImpact must be one of ${CONTRACT_CHANGES.join(', ')} or empty`)
    const rows = list(architecture, 'components', 'architecture.components')
    for (let at = 0; at < rows.length; at += 1) {
      const path = `architecture.components[${at}]`
      const item = keys(rows[at], path, ['id', 'name', 'responsibility', 'owner', 'owns', 'dependsOn'])
      if (item === null) continue
      const id = string(item, 'id', `${path}.id`, true)
      if (id !== '') componentIds.add(id)
      string(item, 'name', `${path}.name`, false, LIMITS.name)
      string(item, 'responsibility', `${path}.responsibility`, false, LIMITS.responsibility)
      string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
      const owns = strings(item, 'owns', `${path}.owns`)
      const dependsOn = strings(item, 'dependsOn', `${path}.dependsOn`)
      components.push({ id, owns, dependsOn })
    }
    unique(rows, 'architecture.components')
  }

  // data
  const dataIds = new Set()
  const dataItems = []
  const dataRows = list(raw, 'data', 'data')
  for (let at = 0; at < dataRows.length; at += 1) {
    const path = `data[${at}]`
    const item = keys(dataRows[at], path, ['id', 'name', 'owner', 'ownerComponentId', 'description'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') dataIds.add(id)
    string(item, 'name', `${path}.name`, false, LIMITS.name)
    string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
    const ownerComponentId = string(item, 'ownerComponentId', `${path}.ownerComponentId`, false, LIMITS.ownerComponentId)
    string(item, 'description', `${path}.description`, false, LIMITS.description)
    dataItems.push({ id, ownerComponentId })
  }
  unique(dataRows, 'data')

  // contracts: removed is deliberately not an enum value.
  const contractIds = new Set()
  const contracts = list(raw, 'contracts', 'contracts')
  for (let at = 0; at < contracts.length; at += 1) {
    const path = `contracts[${at}]`
    const item = keys(contracts[at], path, ['id', 'name', 'between', 'change', 'register', 'description'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') contractIds.add(id)
    string(item, 'name', `${path}.name`, false, LIMITS.name)
    strings(item, 'between', `${path}.between`)
    const register = string(item, 'register', `${path}.register`, false)
    if (register !== '' && register !== 'behaviour' && register !== 'implementation') {
      add('invalid_enum', `${path}.register`, 'register must be behaviour or implementation')
    }
    const change = string(item, 'change', `${path}.change`, true)
    if (change === 'removed') {
      add('invalid_enum', `${path}.change`, 'change:"removed" is not supported; use change:"breaking" and describe the removal in description')
    } else if (change !== '' && !CONTRACT_CHANGES.includes(change)) {
      add('invalid_enum', `${path}.change`, `change must be one of ${CONTRACT_CHANGES.join(', ')}`)
    }
    string(item, 'description', `${path}.description`, false, LIMITS.description)
  }
  unique(contracts, 'contracts')

  // invariants
  const invariants = list(raw, 'invariants', 'invariants')
  for (let at = 0; at < invariants.length; at += 1) {
    const path = `invariants[${at}]`
    const item = keys(invariants[at], path, ['id', 'text', 'scope'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'text', `${path}.text`, true, LIMITS.invariantText)
    string(item, 'scope', `${path}.scope`, false, LIMITS.invariantScope)
  }
  unique(invariants, 'invariants')

  // decisions
  const decisions = list(raw, 'decisions', 'decisions')
  for (let at = 0; at < decisions.length; at += 1) {
    const path = `decisions[${at}]`
    const item = keys(decisions[at], path, ['id', 'decision', 'rationale', 'alternatives', 'requirementIds'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'decision', `${path}.decision`, true, LIMITS.decision)
    string(item, 'rationale', `${path}.rationale`, true, LIMITS.rationale)
    strings(item, 'alternatives', `${path}.alternatives`, LIMITS.alternatives)
    strings(item, 'requirementIds', `${path}.requirementIds`)
  }
  unique(decisions, 'decisions')

  // openQuestions
  const questions = list(raw, 'openQuestions', 'openQuestions')
  for (let at = 0; at < questions.length; at += 1) {
    const path = `openQuestions[${at}]`
    const item = keys(questions[at], path, ['id', 'question', 'owner', 'blocks', 'answer'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'question', `${path}.question`, true, LIMITS.question)
    string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
    if (item.blocks !== undefined && typeof item.blocks !== 'boolean') add('invalid_type', `${path}.blocks`, 'must be a boolean')
    string(item, 'answer', `${path}.answer`, false, LIMITS.answer)
  }
  unique(questions, 'openQuestions')

  // sizing
  const sizing = object(raw, 'sizing', 'sizing')
  if (sizing !== null) {
    keys(sizing, 'sizing', ['class', 'reasons'])
    const klass = sizing.class === undefined || sizing.class === null ? '' : string(sizing, 'class', 'sizing.class')
    if (klass !== '' && !CHANGE_CLASSES.includes(klass)) add('invalid_enum', 'sizing.class', `class must be one of ${CHANGE_CLASSES.join(', ')}`)
    strings(sizing, 'reasons', 'sizing.reasons', LIMITS.sizingReasons)
  }

  // designRef: mapRev is the drift key; at is a validated timestamp when supplied.
  const designRef = object(raw, 'designRef', 'designRef')
  if (designRef !== null) {
    keys(designRef, 'designRef', ['mapRev', 'at', 'source'])
    if (!Number.isSafeInteger(designRef.mapRev) || designRef.mapRev < 0) add('invalid_type', 'designRef.mapRev', 'must be a non-negative integer')
    const at = string(designRef, 'at', 'designRef.at')
    if (at !== '' && Number.isNaN(Date.parse(at))) add('invalid_timestamp', 'designRef.at', 'must be a parseable ISO timestamp')
    string(designRef, 'source', 'designRef.source')
  }

  // goalId / goalHistory
  string(raw, 'goalId', 'goalId', false, LIMITS.goalId)
  strings(raw, 'goalHistory', 'goalHistory', LIMITS.goalHistory)

  // trace
  const trace = list(raw, 'trace', 'trace')
  for (let at = 0; at < trace.length; at += 1) {
    const path = `trace[${at}]`
    const item = keys(trace[at], path, ['requirementId', 'processId', 'componentId', 'contractIds', 'dataIds', 'status', 'tasks', 'reason'])
    if (item === null) continue
    const requirementId = string(item, 'requirementId', `${path}.requirementId`, true)
    if (requirementId !== '' && !requirementIds.has(requirementId)) add('invalid_reference', `${path}.requirementId`, `unknown requirementId "${requirementId}"`)
    const processId = string(item, 'processId', `${path}.processId`)
    if (processId !== '' && !processIds.has(processId)) add('invalid_reference', `${path}.processId`, `unknown processId "${processId}"`)
    const componentId = string(item, 'componentId', `${path}.componentId`)
    if (componentId !== '' && !componentIds.has(componentId)) add('invalid_reference', `${path}.componentId`, `unknown componentId "${componentId}"`)
    for (const id of strings(item, 'contractIds', `${path}.contractIds`)) {
      if (!contractIds.has(id)) add('invalid_reference', `${path}.contractIds`, `unknown contract id "${id}"`)
    }
    for (const id of strings(item, 'dataIds', `${path}.dataIds`)) {
      if (!dataIds.has(id)) add('invalid_reference', `${path}.dataIds`, `unknown data id "${id}"`)
    }
    const traceStatus = item.status === undefined ? 'planned' : string(item, 'status', `${path}.status`)
    if (!TRACE_STATUSES.includes(traceStatus)) add('invalid_enum', `${path}.status`, `status must be one of ${TRACE_STATUSES.join(', ')}`)
    string(item, 'reason', `${path}.reason`, false, LIMITS.reason)
    const tasks = list(item, 'tasks', `${path}.tasks`)
    for (let taskAt = 0; taskAt < tasks.length; taskAt += 1) {
      const taskPath = `${path}.tasks[${taskAt}]`
      const task = keys(tasks[taskAt], taskPath, ['taskId', 'role', 'at', 'evidence'])
      if (task === null) continue
      string(task, 'taskId', `${taskPath}.taskId`, true)
      string(task, 'role', `${taskPath}.role`, false, LIMITS.taskRole)
      string(task, 'at', `${taskPath}.at`)
      // An entry is the six-field evidence object, or a string written before that object
      // existed. The string is read as legacy text; the object is the only new shape.
      const evidence = list(task, 'evidence', `${taskPath}.evidence`)
      if (evidence.length > LIMITS.evidence && enforcing) add('limit_exceeded', `${taskPath}.evidence`, `must have at most ${LIMITS.evidence} items (got ${evidence.length})`)
      for (let evidenceAt = 0; evidenceAt < evidence.length; evidenceAt += 1) {
        const evidencePath = `${taskPath}.evidence[${evidenceAt}]`
        const entry = evidence[evidenceAt]
        if (typeof entry === 'string') {
          if (entry.trim() === '') add('missing_field', evidencePath, 'must not be empty')
          continue
        }
        const objectEntry = keys(entry, evidencePath, EVIDENCE_KEYS)
        if (objectEntry === null) continue
        string(objectEntry, 'runId', `${evidencePath}.runId`, true)
        string(objectEntry, 'caseId', `${evidencePath}.caseId`, true)
        string(objectEntry, 'finishedAt', `${evidencePath}.finishedAt`, true)
        if (typeof objectEntry.exitCode !== 'number' || !Number.isSafeInteger(objectEntry.exitCode)) add('invalid_type', `${evidencePath}.exitCode`, 'must be an integer')
        strings(objectEntry, 'coveredCriterionIds', `${evidencePath}.coveredCriterionIds`, 0)
        const evidenceBuild = object(objectEntry, 'build', `${evidencePath}.build`)
        if (evidenceBuild === null) {
          add('missing_field', `${evidencePath}.build`, 'must name the tree or build the run checked')
        } else {
          keys(evidenceBuild, `${evidencePath}.build`, ['kind', 'hash'])
          const evidenceKind = string(evidenceBuild, 'kind', `${evidencePath}.build.kind`, true)
          if (evidenceKind !== '' && evidenceKind !== 'tree' && evidenceKind !== 'build') add('invalid_enum', `${evidencePath}.build.kind`, "build.kind must be 'tree' or 'build'")
          string(evidenceBuild, 'hash', `${evidencePath}.build.hash`, true)
        }
      }
    }
  }

  // ownership: data.ownerComponentId is canonical, component.owns is legacy input/projection.
  for (const component of components) {
    for (const owned of component.owns) {
      if (!dataIds.has(owned)) add('invalid_reference', `architecture.components[${components.indexOf(component)}].owns`, `unknown owned data "${owned}"`)
    }
    for (const dependency of component.dependsOn) {
      if (!componentIds.has(dependency)) add('invalid_reference', `architecture.components[${components.indexOf(component)}].dependsOn`, `unknown dependency "${dependency}"`)
    }
  }
  for (const data of dataItems) {
    const legacyOwners = components.filter((component) => component.owns.includes(data.id)).map((component) => component.id)
    if (data.ownerComponentId !== '' && !componentIds.has(data.ownerComponentId)) {
      add('invalid_reference', `data[${dataItems.indexOf(data)}].ownerComponentId`, `unknown component id "${data.ownerComponentId}"`)
    }
    if (data.ownerComponentId !== '' && legacyOwners.length > 0 && (legacyOwners.length !== 1 || legacyOwners[0] !== data.ownerComponentId)) {
      add('ownership_conflict', `data[${dataItems.indexOf(data)}].ownerComponentId`, `data "${data.id}" says ownerComponentId "${data.ownerComponentId}" but legacy owns says ${legacyOwners.join(', ')}`)
    }
    if (data.ownerComponentId === '' && legacyOwners.length > 1 && options.allowAmbiguousOwnership !== true) {
      add('ownership_ambiguous', `data[${dataItems.indexOf(data)}].id`, `data "${data.id}" has multiple legacy owners: ${legacyOwners.join(', ')}`)
    }
  }

  // ok means "nothing an ERROR refuses"; a tolerated unknown key is a warning and keeps the record readable.
  return { ok: findings.filter((finding) => finding.severity === 'error').length === 0, findings }
}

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
  }
  if (!RECORD_STATUSES.includes(record.status)) invalid(`status must be one of ${RECORD_STATUSES.join(', ')}`, 'status')
  // Referential integrity is structural: a trace row that points at nothing is a broken
  // document, not a completeness finding, because no later check can decide what it meant.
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

function addFinding(findings, code, severity, path, message) {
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
  if (record.sizing.class === '') addFinding(findings, 'missing_change_class', 'error', 'sizing.class', 'classify the change as L0, L1 or L2')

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
export function completionOf(record, readiness = checkRecord(record)) {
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
  const errors = findings.filter((finding) => finding.severity === 'error').length
  return {
    ok: readiness.ok && errors === 0,
    state: readiness.ok && errors === 0 ? 'complete' : 'in_progress',
    counts,
    findings,
    errors,
    message: readiness.ok && errors === 0
      ? `${counts.proven} proven, ${counts.deferred} deferred, ${counts.rejected} rejected`
      : 'the initiative is not finished: resolve the findings or defer each requirement explicitly',
  }
}

function normalizedInitiative(value) {
  const initiative = asString(value)
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) {
    throw new AnalysisError('invalid_initiative', `initiative must be a kebab-case id (a-z, 0-9, '-', at most 64 chars), got ${JSON.stringify(value)}`)
  }
  return initiative
}

/**
 * Merge the patch's id-keyed arrays onto the stored ones (FX-AC-2).
 *
 * A PATCH NAMES WHAT IT CHANGES: a caller that adds or edits one requirement must not resend the
 * rest, and must not lose the task links of the requirements it did not mention. `requirements`
 * is keyed by `id` and `trace` by `requirementId`: an entry that names a stored row UPDATES that
 * row field by field (the fields it names replace, the fields it omits stay - a status-only
 * retirement keeps the text, criteria and source, and a trace row without `tasks` keeps its
 * links), an unnamed stored row stays where it was, a new entry is appended in patch order. Every
 * other array is still a replacement, and a requirement is retired by its status (rejected,
 * deferred, withdrawn, superseded), never by dropping it from the list.
 */
function mergePatchByIds(patch, current) {
  const out = { ...patch }
  const merge = (stored, incoming, key) => {
    const rows = Array.isArray(incoming) ? incoming : []
    const keyed = new Map()
    for (const row of rows) if (plainObject(row) && asString(row[key]) !== '') keyed.set(asString(row[key]), row)
    // A NAMED ROW IS A PATCH, NOT A REPLACEMENT. Taking the incoming object whole would erase every
    // stored field the caller did not resend - the reason a one-requirement edit used to need the
    // entire record, and the way a status-only trace row lost its tasks.
    const merged = (Array.isArray(stored) ? stored : []).map((row) => {
      const next = keyed.get(asString(row?.[key]))
      if (next === undefined || !plainObject(row)) return (next ?? row)
      // E-W2a: A DELTA NAMES THE REV IT WAS READ AT. The stored row merges field by field, so a
      // delta `{id, fields..., expectedRev}` changes one field without resending the row; a rev
      // that moved under it refuses as stale before anything is written. `expectedRev` is control,
      // not content: it never reaches the stored row.
      if (next.expectedRev !== undefined) {
        if (!Number.isSafeInteger(next.expectedRev) || next.expectedRev !== current.rev) {
          throw new AnalysisError('stale', `the delta for "${asString(row?.[key])}" was read at rev ${String(next.expectedRev)}, the record is at rev ${current.rev}; nothing was written`, { currentRev: current.rev, expectedRev: next.expectedRev })
        }
      }
      const { expectedRev, ...fields } = next
      return { ...row, ...fields }
    })
    const seen = new Set(merged.map((row) => asString(row?.[key])))
    for (const row of rows) {
      if (plainObject(row) && asString(row[key]) !== '' && seen.has(asString(row[key]))) continue
      merged.push(row)
    }
    return merged
  }
  if (Array.isArray(out.requirements) && Array.isArray(current.requirements)) out.requirements = merge(current.requirements, out.requirements, 'id')
  if (Array.isArray(out.trace) && Array.isArray(current.trace)) out.trace = merge(current.trace, out.trace, 'requirementId')
  return out
}

function mergePatch(current, patch) {
  const merged = JSON.parse(JSON.stringify(current))
  // E-W1b: EVERY unknown top-level key is refused in ONE answer, each named. Throwing on the first
  // made a caller fix ten typos in ten round trips. The code and the single-key message are the
  // ones the old throw produced; only the grouping is new.
  const unknown = []
  for (const key of Object.keys(patch)) {
    const value = patch[key]
    if (!PATCHABLE.has(key)) {
      unknown.push(key)
      continue
    }
    if (OBJECT_PATCHES.has(key) && plainObject(value) && plainObject(merged[key])) merged[key] = { ...merged[key], ...value }
    else merged[key] = value
  }
  if (unknown.length > 0) {
    const allowed = [...PATCHABLE].join(', ')
    const message = unknown.length === 1
      ? `patch field "${unknown[0]}" is not part of the Analysis Record; allowed: ${allowed}`
      : `patch fields ${unknown.map((key) => `"${key}"`).join(', ')} are not part of the Analysis Record; allowed: ${allowed}`
    throw new AnalysisError('unknown_field', message, {
      findings: unknown.map((key) => ({ code: 'unknown_field', path: key, severity: 'error', message: `patch field "${key}" is not part of the Analysis Record; allowed: ${allowed}` })),
    })
  }
  return merged
}

function requirementMap(requirements) {
  return new Map(requirements.map((requirement) => [requirement.id, requirement]))
}

/**
 * The capability is a user/caller outcome, not an implementation action. The machine cannot judge
 * whether the outcome is the right one; it can refuse a formulation that names a file, a command
 * or a tool, which is the observable difference between a capability and a task. The vocabulary
 * allows the word "tool" in prose; only a concrete name is refused.
 */
const ACTION_FILE = /\b[\w.-]+\.(?:mjs|js|cjs|ts|tsx|jsx|json|md|ya?ml|sh|ps1|toml|ini|excalidraw)\b/i
const ACTION_PATH = /(?:^|[\s`'"([{])(?:(?:docs|plugins|scripts|state|tests|test|profile|src|app|lib|reports|designmap)\/[\w./-]+|(?:[\w.-]+\/){2,}[\w.-]+|[A-Za-z]:\\[\w.\\-]+)/
const ACTION_COMMAND = /\b(?:node|npm|pnpm|yarn|make|git|bash|zsh|sh|python|python3|docker|kubectl|curl|wget|rg|grep|sed|awk)\s+[-\w/.]/i
const ACTION_COMMAND_TOKEN = /\`(?:node|npm|pnpm|yarn|make|git|bash|zsh|sh|python|python3|docker|kubectl|curl|wget|rg|grep|sed|awk)\`/i
const ACTION_TOOL = /(?:^|[^\w])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?=$|[^\w])/

function capabilityActionOf(value) {
  const text = asString(value)
  if (text === '') return ''
  const match = ACTION_FILE.exec(text) ?? ACTION_PATH.exec(text) ?? ACTION_COMMAND.exec(text) ?? ACTION_COMMAND_TOKEN.exec(text) ?? ACTION_TOOL.exec(text)
  return match === null ? '' : match[0]
}

/**
 * The write-time capability rule. It compares the incoming requirement with the STORED one, not
 * with the patch: a status-only entry must not be read as "text changed", and a patch that names
 * one requirement says nothing about the others. A new requirement and a changed text need a
 * capability; a new requirement on an existing record also needs newRequirementWhy naming the
 * existing requirement that does not cover it.
 */
function requirementWriteRefusal(current, requirements, rev) {
  const previous = requirementMap(current.requirements)
  for (const requirement of requirements) {
    const before = previous.get(requirement.id)
    const added = before === undefined
    const textChanged = before !== undefined && before.text !== requirement.text
    if (!added && !textChanged) continue
    if (requirement.draft === true) continue
    const capability = asString(requirement.capability)
    if (capability === '') {
      return {
        ok: false,
        code: 'capability_required',
        ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
        message: `requirement "${requirement.id}" must carry a capability: what the user or caller gets and what stays true after the code is reworked. State the capability, not a file, command or tool. If the work implements an existing requirement, attach to it with reqIds; if it is side work, use chore:true with choreReason.`,
      }
    }
    const action = capabilityActionOf(capability) || capabilityActionOf(requirement.text)
    if (action !== '') {
      return {
        ok: false,
        code: 'capability_action',
        ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
        message: `requirement "${requirement.id}" names "${action}" in its capability or text: that is a file, command or tool, not a capability. State what the user or caller can do and what remains true; attach the work to an existing requirement (reqIds) or record it as side work (chore:true with choreReason) when it is an action.`,
      }
    }
    if (added && current.requirements.length > 0) {
      const why = asString(requirement.newRequirementWhy)
      const existing = current.requirements.map((row) => row.id)
      if (why === '') {
        return {
          ok: false,
          code: 'new_requirement_why_required',
          ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
          message: `new requirement "${requirement.id}" needs newRequirementWhy naming the existing requirement of this record (${existing.join(', ')}) that does not cover the capability; otherwise attach the work to that requirement (reqIds) or record it as side work (chore:true with choreReason).`,
        }
      }
      if (!existing.some((id) => why.includes(id))) {
        return {
          ok: false,
          code: 'new_requirement_why_invalid',
          ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
          message: `newRequirementWhy for "${requirement.id}" names no existing requirement of this record (${existing.join(', ')}); name the requirement this capability is not covered by, attach the work to it (reqIds), or record it as side work (chore:true with choreReason).`,
        }
      }
    }
  }
  return undefined
}

/** A requirement's weight; a record written before `tier` existed reads as `normal`. */
const tierOf = (requirement) => {
  const tier = asString(requirement?.tier)
  return REQUIREMENT_TIERS.includes(tier) ? tier : 'normal'
}

/** The owner's words that carry a deferral, withdrawal or replacement. */
const ownerQuoteOf = (requirement) => asString(requirement?.ownerQuote) || asString(requirement?.source?.quote)
const decidedByOf = (requirement) => (asString(requirement?.source?.by) === 'owner' ? 'owner' : 'agent')

/**
 * The status-model write rule (ARCH-STATUS-1). A deferral, a withdrawal and a replacement are
 * decisions, not edits: they need a deadline, the owner's words and, for a must, the owner
 * himself. The rule fires on the TRANSITION only, so a migration that completes an existing
 * deferral (previous status already `deferred`) is not refused by the rule it is repairing.
 */
function requirementDecisionRefusal(current, requirements, rev) {
  const previous = requirementMap(current.requirements)
  for (const requirement of requirements) {
    const before = previous.get(requirement.id)
    const wasStatus = asString(before?.status)
    const refusal = (code, message) => ({
      ok: false,
      code,
      ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
      message,
    })
    if (requirement.status === 'deferred' && wasStatus !== 'deferred') {
      if (asString(requirement.expiresAt) === '') {
        return refusal('deferral_expires_required', `requirement "${requirement.id}" cannot be deferred without expiresAt: a deferral is a date in UTC, not an open-ended park`)
      }
      if (Number.isNaN(Date.parse(requirement.expiresAt))) {
        return refusal('deferral_expires_invalid', `requirement "${requirement.id}" has an expiresAt that is not an ISO timestamp: ${requirement.expiresAt}`)
      }
      if (ownerQuoteOf(requirement) === '') {
        return refusal('deferral_owner_quote_required', `requirement "${requirement.id}" cannot be deferred without the owner's quote: record ownerQuote (or source.quote) with the owner's own words`)
      }
      if (tierOf(requirement) === 'must' && decidedByOf(requirement) !== 'owner') {
        return refusal('must_deferral_owner_only', `requirement "${requirement.id}" is tier must and only the owner may defer it; an agent records the owner's decision with source.by "owner"`)
      }
    }
    if (requirement.status === 'withdrawn' && wasStatus !== 'withdrawn' && (ownerQuoteOf(requirement) === '' || decidedByOf(requirement) !== 'owner')) {
      return refusal('withdrawal_owner_only', `requirement "${requirement.id}" is withdrawn only by the owner: record ownerQuote and source.by "owner"`)
    }
    if (requirement.status === 'superseded' && wasStatus !== 'superseded') {
      const replacement = asString(requirement.by)
      const known = replacement !== '' && requirements.some((entry) => entry.id === replacement && entry.id !== requirement.id)
      if (decidedByOf(requirement) !== 'owner' || !known) {
        return refusal('supersession_owner_required', `requirement "${requirement.id}" is superseded only by the owner and must name the replacing requirement in by; got by "${replacement}"`)
      }
    }
    if (before !== undefined && tierOf(before) === 'must' && tierOf(requirement) === 'backlog' && decidedByOf(requirement) !== 'owner') {
      return refusal('must_backlog_owner_only', `requirement "${requirement.id}" is tier must; neither an agent nor a migration may move it to backlog to take it out of the debt`)
    }
  }
  return undefined
}

function requirementChanges(before, after) {
  const previous = requirementMap(before)
  const next = requirementMap(after)
  const changes = []
  for (const requirement of after) {
    if (!previous.has(requirement.id)) changes.push({ id: requirement.id, kind: 'added' })
    else if (requirementSpecHash(previous.get(requirement.id)) !== requirementSpecHash(requirement)) changes.push({ id: requirement.id, kind: 'changed' })
  }
  for (const requirement of before) {
    if (!next.has(requirement.id)) changes.push({ id: requirement.id, kind: 'removed' })
  }
  return changes
}

/**
 * The non-requirement semantic shape. A changed process, decision or open question is as
 * much a change to the analysis as a new component or a breaking contract, so any of them
 * reopens a ready record. Requirements and designRef are handled separately.
 */
function architectureHash(record) {
  return createHash('sha256')
    .update(JSON.stringify(canonical({
      title: record.title,
      requestedSolution: record.requestedSolution,
      businessOutcome: record.businessOutcome,
      process: record.process,
      architecture: record.architecture,
      data: record.data,
      contracts: record.contracts,
      invariants: record.invariants,
      decisions: record.decisions,
      openQuestions: record.openQuestions,
      sizing: record.sizing,
      traceMap: traceMappingOf(record),
    })))
    .digest('hex')
}

function affectedOf(record, input) {
  const affected = {
    requirementIds: new Set(), processIds: new Set(), componentIds: new Set(),
    contractIds: new Set(), dataIds: new Set(), taskIds: new Set(), global: false,
  }
  const kind = asString(input.kind) || 'requirement'
  const targetId = asString(input.targetId)
  const requirementId = asString(input.requirementId)
  let rows = record.trace
  if (requirementId !== '') {
    rows = rows.filter((row) => row.requirementId === requirementId)
    affected.requirementIds.add(requirementId)
  } else if (targetId === '' || kind === 'architecture' || kind === 'design') {
    affected.global = true
  } else if (kind === 'component') {
    affected.componentIds.add(targetId)
    for (const component of record.architecture.components) {
      if (component.dependsOn.includes(targetId)) affected.componentIds.add(component.id)
    }
    for (const data of record.data) {
      const owner = record.architecture.components.find((component) => component.owns.includes(data.id))
      if (owner !== undefined && affected.componentIds.has(owner.id)) affected.dataIds.add(data.id)
    }
    for (const contract of record.contracts) {
      if (contract.between.includes(targetId) || contract.between.some((id) => affected.componentIds.has(id))) affected.contractIds.add(contract.id)
    }
    rows = rows.filter((row) => affected.componentIds.has(row.componentId))
  } else if (kind === 'contract') {
    affected.contractIds.add(targetId)
    const contract = record.contracts.find((entry) => entry.id === targetId)
    for (const id of contract?.between ?? []) affected.componentIds.add(id)
    rows = rows.filter((row) => row.contractIds.includes(targetId) || affected.componentIds.has(row.componentId))
  } else if (kind === 'data') {
    affected.dataIds.add(targetId)
    const owner = record.architecture.components.find((component) => component.owns.includes(targetId))
    if (owner !== undefined) affected.componentIds.add(owner.id)
    rows = rows.filter((row) => row.dataIds.includes(targetId) || affected.componentIds.has(row.componentId))
  } else if (kind === 'invariant') {
    affected.global = true
  } else {
    affected.global = true
  }
  for (const row of rows) {
    affected.requirementIds.add(row.requirementId)
    if (row.processId !== '') affected.processIds.add(row.processId)
    if (row.componentId !== '') affected.componentIds.add(row.componentId)
    for (const id of row.contractIds) affected.contractIds.add(id)
    for (const id of row.dataIds) affected.dataIds.add(id)
    for (const task of row.tasks) affected.taskIds.add(task.taskId)
  }
  if (affected.requirementIds.size === 0) {
    for (const requirement of record.requirements) affected.requirementIds.add(requirement.id)
  }
  return {
    requirementIds: [...affected.requirementIds].sort(),
    processIds: [...affected.processIds].sort(),
    componentIds: [...affected.componentIds].sort(),
    contractIds: [...affected.contractIds].sort(),
    dataIds: [...affected.dataIds].sort(),
    taskIds: [...affected.taskIds].sort(),
    global: affected.global,
  }
}

/**
 * Create the service over one workspace.
 *
 * @param config - `{ dir, historyLimit }`.
 * @param logger - Optional logger; failures never depend on it.
 */
export function createService(config = {}, logger = undefined) {
  const dirName = asString(config.dir) || 'docs/analysis'
  const historyLimit = Number.isSafeInteger(config.historyLimit) && config.historyLimit > 0 ? config.historyLimit : 50
  const storeDir = (cwd) => (isAbsolute(dirName) ? dirName : resolve(cwd, dirName))
  const recordPath = (cwd, initiative) => join(storeDir(cwd), `${initiative}.json`)
  const timestamp = () => new Date().toISOString()
  /**
   * CT-AUTHORITY: the one question only the harness history can answer - does this message exist
   * and does it belong to the owner? The adapter injects `resolveMessage`; without it every
   * message reference is unresolvable and reads as a proposal, the fallback fixed for a
   * composition that exposes no message history.
   */
  const resolveAuthorityMessage = (cwd, requirement, message) => {
    if (typeof config.resolveMessage !== 'function') return false
    try {
      return config.resolveMessage(cwd, requirement, message) === true
    } catch {
      return false
    }
  }

  // READ TOLERANCE, WRITE STRICTNESS. `tolerateUnknownKeys` is passed by the READ paths only
  // (read, list, check, the close-guard's loadAll, the projections); every writer calls without it,
  // so a stored key this version does not know still refuses the write instead of being erased.
  const load = (cwd, initiative, options = {}) => {
    const path = recordPath(cwd, initiative)
    if (!existsSync(path)) return { exists: false, ok: true, path, unknownKeys: [] }
    let raw
    try {
      raw = JSON.parse(readFileSync(path, 'utf8'))
    } catch (error) {
      return { exists: true, ok: false, code: 'malformed', message: `${path} is not readable JSON: ${error.message}`, path }
    }
    // Reading never writes, so content limits are not enforced here: a record stored by an
    // earlier version (or before a limit existed) stays legible rather than becoming
    // unreadable. Every WRITE path validates with the limits enforced.
    const tolerant = options.tolerateUnknownKeys === true
    const validation = validateStrict(raw, { allowAmbiguousOwnership: true, requireContent: false, enforceLimits: false, tolerateUnknownKeys: tolerant })
    if (!validation.ok) {
      return { exists: true, ok: false, code: 'invalid_record', message: validation.findings[0]?.message ?? 'invalid record', findings: validation.findings, path }
    }
    try {
      const record = normalizeRecord(raw, initiative, { allowAmbiguousOwnership: true })
      return {
        exists: true,
        ok: true,
        record,
        path,
        fingerprint: fingerprintStatusOf(record),
        ambiguousOwnership: ambiguousOwnershipOf(record),
        // The keys this reader ignored, named: the caller reports them as warnings.
        unknownKeys: tolerant ? validation.findings.filter((finding) => finding.severity === 'warning') : [],
      }
    } catch (error) {
      return { exists: true, ok: false, code: error?.code ?? 'invalid_record', message: error?.message ?? String(error), path }
    }
  }

  const write = (path, record) => {
    mkdirSync(dirname(path), { recursive: true })
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(temp, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
    renameSync(temp, path)
  }

  const staleOf = (record, fingerprintState) => {
    if (!fingerprintState.matches) return { code: 'fingerprint_mismatch', message: 'the semantic contents no longer match the recorded fingerprint' }
    if (record.pendingImpacts.length > 0) {
      return { code: 'pending_impact', message: `${record.pendingImpacts.length} unresolved impact(s): ${record.pendingImpacts.map((impact) => impact.id || impact.change).join(', ')}` }
    }
    return null
  }

  const describe = (record, fingerprintState = fingerprintStatusOf(record), tolerated = []) => {
    const fingerprintMatches = fingerprintState.matches
    const base = checkRecord(record, { fingerprintMatches, legacyFingerprint: fingerprintState.legacy, legacyVersion: fingerprintState.version })
    // A tolerated unknown key is REPORTED, not swallowed: the check the caller reads carries it as
    // a warning (analysis_check, the read, the projections), and it never turns the record unready.
    const check = tolerated.length === 0 ? base : {
      ...base,
      findings: [...base.findings, ...tolerated],
      warnings: (base.warnings ?? 0) + tolerated.length,
    }
    const completion = completionOf(record, check)
    return {
      rev: record.rev,
      status: record.status,
      updatedAt: record.updatedAt,
      fingerprint: record.fingerprint,
      fingerprintMatches,
      legacyFingerprint: fingerprintState.legacy ? { recognized: true, version: fingerprintState.version } : null,
      stale: staleOf(record, fingerprintState),
      readiness: check,
      check,
      completion,
    }
  }

  const read = (cwd, input = {}) => {
    archiveStale(cwd)
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: true, exists: false, initiative }
    return {
      ok: true,
      exists: true,
      initiative,
      record: loaded.record,
      humanMissing: loaded.record.human === undefined,
      ambiguousOwnership: loaded.ambiguousOwnership === true,
      ...describe(loaded.record, loaded.fingerprint, loaded.unknownKeys),
    }
  }

  const list = (cwd) => {
    archiveStale(cwd)
    const path = storeDir(cwd)
    if (!existsSync(path)) return { ok: true, records: [] }
    const records = []
    for (const name of readdirSync(path).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) continue
      const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
      if (!loaded.ok) {
        records.push({ id: initiative, ok: false, code: loaded.code, message: loaded.message })
        continue
      }
      records.push({
        id: initiative,
        ok: true,
        rev: loaded.record.rev,
        status: loaded.record.status,
        class: loaded.record.sizing.class,
        title: loaded.record.title,
        updatedAt: loaded.record.updatedAt,
        humanMissing: loaded.record.human === undefined,
        legacyFingerprint: loaded.fingerprint?.legacy === true ? { recognized: true, version: loaded.fingerprint.version } : null,
        ambiguousOwnership: loaded.ambiguousOwnership === true,
        stale: staleOf(loaded.record, loaded.fingerprint ?? { matches: false }),
        unknownKeys: (loaded.unknownKeys ?? []).length,
      })
    }
    return { ok: true, records }
  }

  /**
   * Independent readiness findings for a structurally invalid patch. Structural and semantic
   * defects are reported in the SAME response, but a semantic finding inside a structurally
   * broken subtree is dropped: it is a cascade of that defect, not new information.
   */
  const independentSemanticFindings = (cwd, merged, structural) => {
    let normalized
    try {
      normalized = normalizeRecord(merged, merged.id)
    } catch {
      return []
    }
    const check = checkRecord(normalized, { fingerprintMatches: true })
    const broken = structural.map((finding) => finding.path).filter((path) => typeof path === 'string' && path !== '')
    const suppressed = (path) => broken.some((prefix) => path === prefix || path.startsWith(`${prefix}.`) || path.startsWith(`${prefix}[`))
    const seen = new Set(structural.map((finding) => `${finding.code}@${finding.path}`))
    const extra = []
    for (const finding of check.findings) {
      if (finding.severity !== 'error' || finding.code === 'fingerprint_mismatch') continue
      if (suppressed(finding.path)) continue
      const key = `${finding.code}@${finding.path}`
      if (seen.has(key)) continue
      seen.add(key)
      extra.push({ ...finding, source: 'semantic' })
    }
    return extra
  }

  const upsert = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (loaded.exists && !loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    const exists = loaded.exists === true
    const fingerprintState = loaded.fingerprint ?? { matches: false, legacy: false, version: '' }
    const current = exists ? loaded.record : emptyRecord(initiative, timestamp())
    if (exists) {
      if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: current.rev, message: `an edit of "${initiative}" needs the expectedRev it read (current rev ${current.rev})` }
      if (input.expectedRev !== current.rev) return { ok: false, code: 'stale', currentRev: current.rev, message: `expected rev ${input.expectedRev}, the record is at rev ${current.rev}` }
    } else if (input.expectedRev !== undefined && input.expectedRev !== null && input.expectedRev !== 0) {
      return { ok: false, code: 'needs_revision', currentRev: 0, message: `"${initiative}" does not exist yet; create it without expectedRev or with 0` }
    }
    // A hand edit must be acknowledged, not silently blessed by the next write. A fingerprint
    // written by a known earlier version is NOT a hand edit: it is recognised as legacy and
    // this write migrates it (history action "migrate").
    if (exists && fingerprintState.matches !== true && input.acceptHandEdit !== true) {
      return {
        ok: false,
        code: 'fingerprint_mismatch',
        currentRev: current.rev,
        message: `"${initiative}" was edited outside analysis_upsert (semantic fingerprint mismatch). Inspect it, then pass acceptHandEdit: true to record the acknowledgement before any other edit.`,
      }
    }
    const patch = input.patch === undefined ? {} : input.patch
    if (!plainObject(patch)) return { ok: false, code: 'invalid_patch', message: 'patch must be an object' }
    // CT-WRITE (ARCH-WRITE-1): AN AGENT CHANGES EXECUTION STATE, NEVER TRUTH. A patch that names an
    // explicit agent origin may touch requirements[].status, trace (with its evidence), the proof
    // runs it passes and the mechanical human layer; any other field is the owner's and the refusal
    // names it. A caller that names no origin is the store's own method or a trusted composition
    // (the panel reaches the store with by:'human'), not an agent door.
    // THE RULE IS ABOUT EDITS: the first write of a record is how a proposal is created, and an
    // agent's owner basis there becomes a proposal plus a draft (W1-T1), so nothing is authored.
    if (exists && input.by === 'agent') {
      // S4: the record status may come back to ready when the write is a re-ready of a reopened
      // record and every impact it resolves is execution state. Any other status value, or a
      // record that was not reopened by an impact, stays the owner's.
      const statusRefusal = patch.status === undefined ? null : agentReReadyRefusal(current, patch.status, input.resolveImpacts)
      if (statusRefusal !== null) return statusRefusal
      const field = ownerFieldIn(patch, { reReady: patch.status !== undefined })
      if (field !== null) {
        return {
          ok: false,
          code: 'owner_only_field',
          currentRev: current.rev,
          field,
          message: `${field} is owner-authored: an agent writes execution state (requirements[].status, trace, proofRuns, evidence, the human layer); the owner writes the text, criteria, basis, plan and decisions from the panel edit. Nothing was written.`,
        }
      }
    }
    const now = timestamp()
    // CT-AUTHORITY / ARCH-AUTH-2: AN OWNER BASIS IS MINTED, NEVER SUBMITTED. The panel names its
    // origin `by: 'human'`; every other caller - the model tool, a plugin, a test - is an agent.
    // A submitted kind:'owner' that is NEW or CHANGED is minted for the human origin, with the hash
    // computed here over the stored quote bytes; the same payload from an agent is stored as a
    // proposal plus a draft, so the record never claims words the owner did not send it.
    // A row whose basis is byte-identical to the stored one is a PASS-THROUGH (confirm and the
    // auto-archive resubmit whole lists, and an editor may resend what it read): demoting it would
    // erase a basis the owner really gave.
    const origin = input.by === 'human' ? 'human' : 'agent'
    // CANONICAL() RETURNS AN OBJECT, SO ITS RESULT CANNOT BE COMPARED WITH !==: every owner basis
    // read as a NEW submission, and a rewrite that resent an unchanged row demoted it to a
    // proposal plus a draft. The stable JSON of the canonical value is the comparison the rule
    // meant: same bytes, same basis, no submission.
    const storedSources = new Map((current.requirements ?? []).map((row) => [asString(row?.id), plainObject(row?.source) ? JSON.stringify(canonical(row.source)) : '']))
    let submitted = patch
    if (Array.isArray(patch.requirements)) {
      const rows = []
      for (let at = 0; at < patch.requirements.length; at += 1) {
        const row = patch.requirements[at]
        const source = plainObject(row) && plainObject(row.source) ? row.source : null
        const isSubmission = source !== null && asString(source.kind) === 'owner' && storedSources.get(asString(row.id)) !== JSON.stringify(canonical(source))
        if (!isSubmission) {
          rows.push(row)
          continue
        }
        if (origin !== 'human') {
          rows.push({ ...row, draft: true, source: ownerProposalOf(source) })
          continue
        }
        const minted = mintOwnerBasis(source, `requirements[${at}].source`, now)
        if (minted.ok !== true) return { ok: false, code: minted.code, currentRev: current.rev, message: minted.message }
        rows.push({ ...row, source: minted.source })
      }
      submitted = { ...patch, requirements: rows }
    }
    let merged
    try {
      merged = mergePatch(current, exists ? mergePatchByIds(submitted, current) : submitted)
    } catch (error) {
      return {
        ok: false,
        code: error?.code ?? 'invalid_record',
        message: error?.message ?? String(error),
        ...(Array.isArray(error?.details?.findings) ? { findings: error.details.findings } : {}),
      }
    }
    // A trace row that omits `tasks` keeps the links it already has: updating a status or a
    // process mapping must not erase the task -> evidence trace as a side effect.
    if (Array.isArray(patch.trace)) {
      const oldTasks = new Map()
      for (const row of current.trace) {
        const list = oldTasks.get(row.requirementId) ?? []
        oldTasks.set(row.requirementId, [...list, ...row.tasks])
      }
      merged.trace = merged.trace.map((row) => {
        if (row === null || typeof row !== 'object' || row.tasks !== undefined) return row
        const inherited = oldTasks.get(row.requirementId)
        return inherited === undefined ? row : { ...row, tasks: inherited }
      })
    }
    merged.id = initiative
    merged.schemaVersion = SCHEMA_VERSION
    merged.rev = current.rev + 1
    merged.createdAt = exists ? current.createdAt || now : now
    merged.updatedAt = now
    merged.updatedBy = input.by === 'human' ? 'human' : 'agent'
    merged.pendingImpacts = current.pendingImpacts
    merged.history = current.history
    if (input.human !== undefined) merged.human = input.human
    const validation = validateStrict(merged)
    if (!validation.ok) {
      // Structural and SEMANTIC findings come back in one response. A semantic finding that
      // sits inside a structurally broken subtree is suppressed: it is a cascade of the same
      // defect, not independent information.
      const findings = [...validation.findings, ...independentSemanticFindings(cwd, merged, validation.findings)]
      return {
        ok: false,
        code: 'invalid_record',
        currentRev: current.rev,
        findings,
        message: `"${initiative}" has ${findings.length} validation finding(s); first: ${findings[0].path}: ${findings[0].message}`,
      }
    }
    let next
    try {
      next = normalizeRecord(merged, initiative)
    } catch (error) {
      return { ok: false, code: error?.code ?? 'invalid_record', message: error?.message ?? String(error) }
    }
    // CT-AUTHORITY: every basis is bound to the text it now carries. A basis added to an existing
    // requirement - or one recorded without a binding - acts from this write on, without a caller
    // computing the hash. A basis that ALREADY carries one is left alone, and that is what keeps
    // an old quote from approving a new text.
    const changes = exists ? requirementChanges(current.requirements, next.requirements) : []
    for (let at = 0; at < next.requirements.length; at += 1) {
      next.requirements[at] = bindAuthority(next.requirements[at])
    }
    // CONTRACT REGISTERS (ARCH-MIGRATION-1 / B19): behaviour is the owner's promise and moves
    // only through the change operation; implementation is internal and moves only through an
    // invariant migration. A silent edit is refused by name.
    if (exists) {
      const before = new Map((current.contracts ?? []).map((entry) => [entry.id, entry]))
      const after = new Map((next.contracts ?? []).map((entry) => [entry.id, entry]))
      const mode = input.mode === 'change' ? 'change' : input.mode === 'invariant' ? 'invariant' : ''
      for (const [id, entry] of after) {
        const old = before.get(id)
        const changed = old === undefined || ['name', 'between', 'change', 'description'].some((key) => JSON.stringify(old[key]) !== JSON.stringify(entry[key]))
        if (!changed) continue
        if (entry.register === 'behaviour' && mode !== 'change') {
          return { ok: false, code: 'contract_register_change_required', message: 'contract "' + id + '" is in the behaviour register: change it through the change operation (mode change), not an upsert' }
        }
        if (entry.register === 'implementation' && mode !== 'invariant') {
          return { ok: false, code: 'contract_register_migration_required', message: 'contract "' + id + '" is in the implementation register: version it with an invariant migration (mode invariant)' }
        }
      }
      for (const id of before.keys()) {
        if (after.has(id)) continue
        const old = before.get(id)
        if (old.register === 'behaviour' && mode !== 'change') return { ok: false, code: 'contract_register_change_required', message: 'contract "' + id + '" is in the behaviour register: removing it is a change, not an upsert' }
      }
    }

    // goalId is a commitment, not a label: a linked record cannot be detached or relinked
    // while it is ready/completed, because that would let goal completion skip the gate.
    if (exists && current.goalId !== next.goalId) {
      if (current.goalId !== '' && (current.status === 'ready' || current.status === 'completed') && patch.status !== 'completed') {
        return {
          ok: false,
          code: 'goal_link_locked',
          currentRev: current.rev,
          message: `"${initiative}" is linked to goal "${current.goalId}" and is ${current.status}; complete it (or reopen it deliberately) before changing goalId.`,
        }
      }
      if (current.goalId !== '') next.goalHistory = [...new Set([...next.goalHistory, current.goalId])].slice(-50)
    }

    // A semantic change on a ready/completed record is a mid-work change: record the impact
    // immediately so the next delegation cannot silently use the old analysis. ADDED and
    // REMOVED requirements count, not only an edited one; so do process/architecture/data/
    // contract/invariant/decision/open-question edits and a moved designRef.
    // CAPABILITY IS CHECKED AT THE WRITE, AGAINST THE STORED RECORD. A status-only patch carries
    // every requirement, so comparing the patch would report a text change that did not happen.
    const capabilityRefusal = requirementWriteRefusal(current, next.requirements, exists ? current.rev : 0)
    if (capabilityRefusal !== undefined) return capabilityRefusal
    // A DEFERRAL, WITHDRAWAL AND REPLACEMENT ARE DECISIONS (ARCH-STATUS-1). Checked here, at the
    // one write path, so the tools, the commands and a script cannot differ.
    const decisionRefusal = requirementDecisionRefusal(current, next.requirements, exists ? current.rev : 0)
    if (decisionRefusal !== undefined) return decisionRefusal
    // CT-INDEPENDENCE: a DIRECT transition to proven is the same proof as a close, written in the
    // same revision. Without admissible proofRuns this refuses and the record is not written, even
    // when the caller offered a waiver. A requirement that was already proven is not re-judged.
    const proof = applyProofRuns(cwd, current, next, input.proofRuns, exists, asString(input.implementerPreset))
    if (proof.ok === false) {
      return { ...proof, ...(exists ? { currentRev: current.rev } : {}) }
    }
    // MOVING THE CRITERIA INVALIDATES THE PROOF. A proven requirement whose criterion set changed
    // returns to unverified; the trace evidence stays as history, and a new admissible run must
    // prove the new set (ARCH-STATUS-1).
    if (exists) {
      const previous = requirementMap(current.requirements)
      for (const requirement of next.requirements) {
        const before = previous.get(requirement.id)
        if (before?.status !== 'proven' || requirement.status !== 'proven') continue
        if (requirementCriteriaHash(before) === requirementCriteriaHash(requirement)) continue
        requirement.status = 'unverified'
        delete requirement.build
        delete requirement.provenAt
      }
    }
    // ONE STATUS FOR THE REQUIREMENT AND ITS TRACE ROW (PR-1). The record and the trace are two
    // halves of the same answer; a status change that leaves the row saying `proven` keeps a proof
    // that no longer stands. A terminal requirement decides the row; an open one leaves the
    // trace-only `in_progress` alone.
    const requirementById = new Map(next.requirements.map((requirement) => [requirement.id, requirement]))
    for (const row of next.trace) {
      const requirement = requirementById.get(row.requirementId)
      if (requirement === undefined) continue
      const wanted = traceStatusForRequirement(requirement.status)
      if (wanted === 'planned' && row.status === 'in_progress') continue
      row.status = wanted
      if (wanted === 'deferred' && asString(row.reason) === '' && asString(requirement.reason) !== '') row.reason = asString(requirement.reason)
    }
    for (const change of changes) {
      if (change.kind !== 'removed') continue
      const tracedTasks = current.trace
        .filter((row) => row.requirementId === change.id)
        .flatMap((row) => row.tasks)
      if (tracedTasks.length > 0) {
        return {
          ok: false,
          code: 'requirement_has_tasks',
          currentRev: current.rev,
          message: `requirement "${change.id}" still has ${tracedTasks.length} traced task(s); removing it would erase the task trace. Mark it rejected or deferred with a reason instead.`,
        }
      }
    }
    // Removing a task link from a ready record is the same kind of erasure as removing a
    // requirement that still has tasks: refuse it, so task_close cannot be re-opened by
    // rewriting the trace.
    const oldTaskIds = new Set(current.trace.flatMap((row) => row.tasks.map((task) => task.taskId)))
    for (const row of next.trace) for (const task of row.tasks) oldTaskIds.delete(task.taskId)
    if (exists && oldTaskIds.size > 0) {
      return {
        ok: false,
        code: 'trace_task_removal',
        currentRev: current.rev,
        message: `the trace still links task(s) ${[...oldTaskIds].join(', ')}; removing a task link from a ${current.status} record is refused. Update the requirement status or evidence instead.`,
      }
    }
    // S4: READINESS IS NOT A SECOND AUTHORING DOOR. An agent may bring the record to ready only
    // when no owner-authored field moved in this write: a text, criterion or basis change waits
    // for the owner. The mask above names fields; this guard reads the result, so a future widening
    // of the mask cannot turn readiness into authorship.
    if (exists && input.by === 'agent' && next.status === 'ready') {
      const moved = ownerAuthorshipMoved(current, next)
      if (moved !== null) {
        return {
          ok: false,
          code: 'owner_confirm_required',
          currentRev: current.rev,
          message: `${moved}; the owner confirms an authorship change from the panel, readiness alone cannot. Nothing was written.`,
        }
      }
    }
    const semanticImpacts = []
    if (exists && (current.status === 'ready' || current.status === 'completed')) {
      for (const change of changes) {
        semanticImpacts.push({
          kind: 'requirement',
          requirementId: change.id,
          change: `requirement "${change.id}" ${change.kind} in analysis_upsert`,
          affected: affectedOf(current, { requirementId: change.id }),
        })
      }
      if (architectureHash(current) !== architectureHash(next)) {
        semanticImpacts.push({
          kind: 'architecture',
          requirementId: '',
          change: 'semantic shape changed in analysis_upsert (process/business outcome/architecture/data/contracts/invariants/decisions/open questions/sizing)',
          affected: affectedOf(current, { kind: 'architecture' }),
        })
      }
    }
    if (semanticImpacts.length > 0) {
      for (const impact of semanticImpacts) {
        next.pendingImpacts.push({
          id: `impact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          at: now,
          source: 'upsert',
          by: next.updatedBy,
          kind: impact.kind,
          requirementId: impact.requirementId,
          targetId: '',
          change: impact.change,
          status: 'pending',
          affected: impact.affected,
        })
      }
      if (patch.status === undefined) next.status = 'draft'
    }
    const pendingBefore = next.pendingImpacts.length
    if (input.resolveImpacts !== undefined) {
      if (input.resolveImpacts === 'all') next.pendingImpacts = []
      else if (Array.isArray(input.resolveImpacts)) {
        const ids = new Set(asStringArray(input.resolveImpacts))
        const known = new Set(next.pendingImpacts.map((impact) => impact.id))
        const unknown = [...ids].filter((id) => !known.has(id))
        if (unknown.length > 0) return { ok: false, code: 'unknown_impact', message: `no pending impact with id ${unknown.join(', ')}` }
        next.pendingImpacts = next.pendingImpacts.filter((impact) => !ids.has(impact.id))
      } else {
        return { ok: false, code: 'invalid_resolve', message: "resolveImpacts must be 'all' or an array of impact ids" }
      }
    }
    // THE RESOLVED PATH IS VISIBLE IN THE HISTORY: how many impacts this revision closed, not only
    // that the revision happened.
    const resolvedCount = pendingBefore - next.pendingImpacts.length
    if (next.designRef !== null && next.designRef.at === '') next.designRef.at = now
    next.fingerprint = fingerprintOf(next)
    const readiness = checkRecord(next, { fingerprintMatches: true })
    const completion = completionOf(next, readiness)
    if (next.status === 'ready' && !readiness.ok) {
      return { ok: false, code: 'analysis_incomplete', currentRev: current.rev, findings: readiness.findings, message: `"${initiative}" cannot be ready: ${readiness.errors} error(s), first: ${readiness.findings.find((finding) => finding.severity === 'error')?.message ?? 'unknown'}` }
    }
    if (next.status === 'completed' && !completion.ok) {
      return { ok: false, code: 'completion_blocked', currentRev: current.rev, findings: [...readiness.findings, ...completion.findings], message: `"${initiative}" cannot be completed: ${completion.findings.find((finding) => finding.severity === 'error')?.message ?? completion.message}` }
    }
    const migrating = exists && fingerprintState.legacy === true
    // A re-ready is its own action in the history: the record went back to ready on an impact the
    // orchestrator resolved, not on an edit of the owner's analysis.
    const reReady = exists && input.by === 'agent' && next.status === 'ready' && current.status === 'draft'
    const action = migrating ? 'migrate' : (exists ? (reReady ? 're-ready' : 'upsert') : 'create')
    const notes = [
      migrating
        ? `migrated the ${fingerprintState.version} semantic fingerprint to the current schema${semanticImpacts.length > 0 ? `; impacts: ${semanticImpacts.length}` : ''}`
        : (input.acceptHandEdit === true
          ? 'accepted a hand edit'
          : (changes.length > 0
            ? `requirements: ${changes.map((change) => `${change.id} ${change.kind}`).join(', ')}${semanticImpacts.length > 0 ? `; impacts: ${semanticImpacts.length}` : ''}`
            : (semanticImpacts.length > 0 ? `impacts: ${semanticImpacts.length}` : ''))),
      reReady ? 'the orchestrator resolved every pending impact and returned the record to ready' : '',
      proof.proven === undefined || proof.proven.length === 0 ? '' : `proven: ${proof.proven.join(', ')}`,
      resolvedCount === 0 ? '' : `resolved ${resolvedCount} impact(s)`,
    ].filter((note) => note !== '')
    next.history = [...next.history, {
      revision: next.rev,
      at: now,
      editedBy: next.updatedBy,
      action,
      status: next.status,
      summary: notes.join('; '),
    }].slice(-historyLimit)
    write(loaded.path, next)
    return {
      ok: true,
      created: !exists,
      rev: next.rev,
      record: next,
      readiness: checkRecord(next, { fingerprintMatches: true }),
      check: checkRecord(next, { fingerprintMatches: true }),
      completion: completionOf(next, checkRecord(next, { fingerprintMatches: true })),
    }
  }


  /** Requirements that are neither a draft nor auto-archived: the only ones a plan counts. */
  const activeRequirements = (record) => (record.requirements ?? []).filter((requirement) => requirement.draft !== true && requirement.archivedAt === undefined)

  /**
   * The intake: one owner message becomes a DRAFT requirement with the verbatim quote. A draft
   * is a flag on the record, not a status, so every existing gate keeps its status vocabulary.
   */
  const draftRequirement = (cwd, input = {}) => {
    const quote = asString(input.quote).trim()
    if (quote === '') return { ok: false, code: 'intake_quote_required', message: 'a draft requirement needs the owner\'s verbatim quote; quote is empty' }
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (!loaded.exists || !loaded.ok) return { ok: false, code: 'analysis_required', message: 'write the Analysis Record first with analysis_upsert' }
    const text = asString(input.text).trim()
    if (text === '') return { ok: false, code: 'intake_text_required', message: 'a draft requirement needs the owner\'s message text' }
    const current = loaded.record
    const wanted = asString(input.id).trim()
    const id = wanted !== '' ? wanted : 'REQ-' + String(current.requirements.length + 1).padStart(3, '0')
    if (current.requirements.some((requirement) => requirement.id === id)) return { ok: false, code: 'intake_id_exists', message: 'requirement ' + id + ' already exists' }
    const now = timestamp()
    // CT-AUTHORITY: the draft carries the basis it was taken from. Without one it is the agent's
    // proposal quoting the owner - readable, never an approval on its own.
    const basis = plainObject(input.source) ? { by: 'owner', quote, ...input.source } : { by: 'owner', quote, kind: 'proposal' }
    const requirement = { id, kind: 'FR', text, acceptance: [], status: 'unverified', source: basis, draft: true, updatedAt: now }
    // The origin travels with the draft: the panel's own submission can mint an owner basis, the
    // agent tool cannot (ARCH-AUTH-2).
    return upsert(cwd, { initiative, expectedRev: current.rev, patch: { requirements: [...current.requirements, requirement] }, human: input.human, by: input.by })
  }

  /**
   * Confirmation: one operation removes the draft flag, keeps the quote, and lets the mirror run.
   * It is the OWNER's act (CT-WRITE): an explicit agent origin is refused before anything is read
   * or written, so the panel is the only door that confirms a draft.
   */
  const confirmRequirement = (cwd, input = {}) => {
    if (input.by === 'agent') {
      return { ok: false, code: 'human_origin_required', message: 'confirm is the owner action: the panel confirms a draft, an agent cannot; nothing was written' }
    }
    const initiative = normalizedInitiative(input.initiative)
    const id = asString(input.id).trim()
    if (id === '') return { ok: false, code: 'intake_id_required', message: 'confirm needs the draft requirement id' }
    const loaded = load(cwd, initiative)
    if (!loaded.exists || !loaded.ok) return { ok: false, code: 'analysis_required', message: 'the Analysis Record does not exist' }
    const current = loaded.record
    const draft = current.requirements.find((requirement) => requirement.id === id)
    if (draft === undefined) return { ok: false, code: 'intake_requirement_missing', message: 'requirement ' + id + ' does not exist' }
    if (draft.draft !== true) return { ok: false, code: 'intake_not_draft', message: 'requirement ' + id + ' is not a draft' }
    const now = timestamp()
    const approvalMessage = plainObject(input.approval) && plainObject(input.approval.message) ? input.approval.message : undefined
    // A HUMAN CONFIRMATION IS THE OWNER'S ACT ON THE WORDS THEY GAVE (CT-AUTHORITY). The agent's
    // draft carries the owner's verbatim quote as a proposal, which has no separate approval
    // message to resolve; leaving it a proposal made every draft unconfirmable
    // (authority_approval_required). The human door mints the owner basis from that quote here.
    // An explicit agent origin never reaches this point (refused above), and a proposal that
    // already carries the owner's approval keeps the approval path instead of being rewritten.
    let nextSource = plainObject(draft.source) ? draft.source : undefined
    if (input.by === 'human' && asString(nextSource?.kind) === 'proposal' && approvalMessage === undefined && !plainObject(nextSource?.approval)) {
      const minted = mintOwnerBasis(nextSource, `requirements[${id}].source`, now)
      if (minted.ok !== true) return { ok: false, code: minted.code, currentRev: current.rev, message: minted.message }
      nextSource = minted.source
    }
    const requirements = current.requirements.map((requirement) => {
      if (requirement.id !== id) return requirement
      const next = { ...requirement, draft: false, updatedAt: now }
      if (nextSource !== undefined) next.source = nextSource
      // AN APPROVAL OF A PROPOSAL IS A SEPARATE OWNER MESSAGE, BOUND TO THIS TEXT (CT-AUTHORITY).
      // It is attached here, not inferred from the edit; the agent stays the author.
      if (asString(requirement.source?.kind) === 'proposal' && approvalMessage !== undefined) {
        next.source = { ...requirement.source, approval: { message: approvalMessage, specHash: requirementBasisHash(requirement) } }
      }
      return next
    })
    // CONFIRMATION NEEDS A BASIS THE RECORD CAN CHECK. A proposal without a resolvable approval, a
    // message the history cannot resolve, a document whose bytes moved: the draft stays a draft.
    const target = requirements.find((requirement) => requirement.id === id)
    const authority = authorityOf(target, { cwd, resolveMessage: (row, message) => resolveAuthorityMessage(cwd, row, message) })
    if (authority.approved !== true) {
      return { ok: false, code: 'authority_required', message: `requirement "${id}" stays a draft: its basis is not an approval (${authority.code}). Record the owner's message, the document with its sha256 and section, or an approval bound to this text and its criteria` }
    }
    // THE ORIGIN TRAVELS WITH THE WRITE. Without it the minted owner basis reached upsert as an
    // agent submission and was demoted back to a proposal plus a draft in the same call.
    return upsert(cwd, { initiative, expectedRev: current.rev, patch: { requirements }, human: input.human, by: input.by })
  }

  /**
   * Auto-archive: a planned requirement that did not move for REQUIREMENT_ARCHIVE_DAYS is marked
   * archivedAt/archiveReason. The status stays planned and the row stays in the record, so the
   * history and the REQ mirror keep it; proven, violated, drafts and fresh rows are untouched.
   */
  const archiveStale = (cwd, now = new Date()) => {
    const cutoff = new Date(now.getTime() - REQUIREMENT_ARCHIVE_DAYS * 86400000).toISOString()
    const archived = []
    const dir = storeDir(cwd)
    if (!existsSync(dir)) return { ok: true, archived, records: 0 }
    for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      const loaded = load(cwd, initiative)
      if (!loaded.exists || !loaded.ok) continue
      const current = loaded.record
      let changed = false
      const requirements = current.requirements.map((requirement) => {
        if (requirement.status !== 'planned' || requirement.draft === true || requirement.archivedAt !== undefined) return requirement
        const moved = requirement.updatedAt ?? current.updatedAt
        if (typeof moved !== 'string' || moved >= cutoff) return requirement
        changed = true
        const reason = 'автоархив: planned без движения с ' + moved + ' (порог ' + REQUIREMENT_ARCHIVE_DAYS + ' дней)'
        archived.push({ initiative, id: requirement.id, at: now.toISOString(), reason })
        return { ...requirement, archivedAt: now.toISOString(), archiveReason: reason }
      })
      if (changed) upsert(cwd, { initiative, expectedRev: current.rev, patch: { requirements } })
    }
    return { ok: true, archived, records: archived.length }
  }

  /**
   * THE OWNER REMOVES A REQUIREMENT FROM THE PLAN (MC-1). The row stays in the record and the
   * trace stays with it: `archivedAt` takes it out of `activeRequirements` (the plan and its
   * counters), while the record, its history entry and the trace keep the text and the evidence.
   * An explicit confirmation and a reason are required; a missing requirement is a refusal,
   * never a silent no-op.
   */
  const archiveRequirement = (cwd, input = {}) => {
    if (input.confirm !== true) return { ok: false, code: 'confirmation_required', message: 'removing a requirement from the plan needs confirm: true' }
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    if (requirementId === '') return { ok: false, code: 'requirement_required', message: 'removing a requirement from the plan needs requirementId' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'removing a requirement from the plan needs a reason; it is recorded with the requirement' }
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'removing a requirement needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    const requirement = loaded.record.requirements.find((row) => row.id === requirementId)
    if (requirement === undefined) return { ok: false, code: 'requirement_missing', message: 'requirement "' + requirementId + '" is not in record "' + initiative + '"' }
    const at = timestamp()
    const result = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: [{ id: requirementId, archivedAt: at, archiveReason: reason }] },
      human: input.human,
      by: 'human',
    })
    if (result?.ok === false) return result
    return { ok: true, rev: result.rev, initiative, requirementId, archivedAt: at, archiveReason: reason, requirement: (result.record?.requirements ?? []).find((row) => row.id === requirementId) ?? null, record: result.record }
  }

  /**
   * THE OWNER CLOSES A REQUIREMENT BY DECISION (MC-4): deferred or rejected with a reason and
   * the owner's own words. The store's own status rules still fire (a deferral needs a date and
   * a quote, a must-tier deferral is the owner's alone); this method only builds the row.
   */
  const decideRequirement = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    if (requirementId === '') return { ok: false, code: 'requirement_required', message: 'closing a requirement by decision needs requirementId' }
    const status = asString(input.status).toLowerCase()
    if (!['deferred', 'rejected'].includes(status)) return { ok: false, code: 'status_invalid', message: 'a decision closes a requirement as deferred or rejected; got "' + status + '"' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'closing a requirement by decision needs a reason; it is written to the journal' }
    const quote = asString(input.ownerQuote) || reason
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'a decision needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    if (!loaded.record.requirements.some((row) => row.id === requirementId)) return { ok: false, code: 'requirement_missing', message: 'requirement "' + requirementId + '" is not in record "' + initiative + '"' }
    const row = {
      id: requirementId,
      status,
      reason,
      ownerQuote: quote,
      source: { by: 'owner', quote },
      ...(status === 'deferred' ? { expiresAt: asString(input.expiresAt) } : {}),
    }
    const result = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: [row] },
      human: input.human,
      by: 'human',
    })
    if (result?.ok === false) return result
    return { ok: true, rev: result.rev, initiative, requirementId, status, reason, ownerQuote: quote, requirement: (result.record?.requirements ?? []).find((entry) => entry.id === requirementId) ?? null, record: result.record }
  }

  /**
   * THE OWNER OPENS AN INITIATIVE FROM THE PANEL (MC-3): a title and the owner's human layer are
   * enough for a record the owner then formulates. Everything else keeps the store's defaults.
   */
  const createInitiative = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const title = asString(input.title)
    if (title === '') return { ok: false, code: 'title_required', message: 'a new initiative needs a title' }
    const result = upsert(cwd, {
      initiative,
      expectedRev: 0,
      patch: { title, ...(plainObject(input.patch) ? input.patch : {}) },
      human: input.human,
      by: 'human',
    })
    return result
  }

  /**
   * THE ONE EVIDENCE RULE BOTH DELETES ASK. A slice of a record carries proof when a requirement
   * is proven or violated, or a trace task recorded an evidence entry. removeInitiative asks it
   * about the whole record; deleteRequirement asks it about the one requirement and its trace row,
   * so a single delete cannot drop what the initiative delete already protects.
   */
  const carriesEvidence = (requirements, trace) =>
    requirements.some((requirement) => requirement.status === 'proven' || requirement.status === 'violated')
    || trace.some((row) => (Array.isArray(row.tasks) ? row.tasks : []).some((task) => Array.isArray(task.evidence) && task.evidence.length > 0))

  /**
   * THE OWNER REMOVES AN INITIATIVE FROM THE PLAN (MC-3). Confirmation and a reason are required;
   * a record that carries evidence is refused, because deleting it would delete the proof. The
   * whole record is written to `docs/analysis/.removed.jsonl` before the file is unlinked, so
   * the decision leaves a trail; the plan and counters stop counting it.
   */
  const removeInitiative = (cwd, input = {}) => {
    if (input.confirm !== true) return { ok: false, code: 'confirmation_required', message: 'removing an initiative from the plan needs confirm: true' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'removing an initiative from the plan needs a reason; it is written to the journal' }
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'removing an initiative needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    const record = loaded.record
    const evidence = carriesEvidence(record.requirements, record.trace)
    if (evidence) {
      return { ok: false, code: 'initiative_has_evidence', currentRev: record.rev, message: 'initiative "' + initiative + '" carries proven requirements or recorded evidence; close or defer them first, because removing the record would delete the proof' }
    }
    const at = timestamp()
    const path = join(storeDir(cwd), initiative + '.json')
    appendFileSync(join(storeDir(cwd), '.removed.jsonl'), JSON.stringify({ at, by: 'human', reason, initiative, rev: record.rev, record }) + '\n')
    unlinkSync(path)
    return { ok: true, initiative, rev: record.rev, removedAt: at, tombstone: '.removed.jsonl' }
  }


  /**
   * THE OWNER DELETES ONE REQUIREMENT (W8-T2 / R-CONTROL), and the record stays whole.
   *
   * NEVER A SECOND WRITER: each component closes what it owns. The taskboard closes its own rows
   * through the closeTask adapter BEFORE the record changes; the case library marks its own cases
   * through orphanCase and the cases are REPORTED, never deleted here; the state core appends the
   * plan event through journal. The record itself removes its own requirement row and its trace
   * row, then writes a tombstone line in the same file and envelope as removeInitiative
   * (docs/analysis/.removed.jsonl) so the removal explains itself to a reader of the history.
   *
   * The call requires the revision it read, a reason, and the owner origin: a delete is a
   * decision, not an edit an agent makes mid-task.
   */
  const deleteRequirement = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const id = asString(input.id)
    const reason = asString(input.reason)
    if (id === '') return { ok: false, code: 'requirement_id_required', message: 'deleteRequirement needs the requirement id' }
    if (reason === '') return { ok: false, code: 'reason_required', message: 'deleting a requirement needs a reason; it is written to the tombstone and the plan journal' }
    if (asString(input.by) !== 'human') return { ok: false, code: 'owner_required', message: 'deleting a requirement is the owner action: pass by:"human" from the panel; an agent retires a requirement by status or reports the defect' }
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    const record = loaded.record
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: 'deleting a requirement needs the expectedRev it read (current rev ' + record.rev + ')' }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + record.rev }
    const requirement = record.requirements.find((row) => row.id === id)
    if (requirement === undefined) return { ok: false, code: 'requirement_not_found', currentRev: record.rev, message: 'no requirement "' + id + '" in "' + initiative + '"' }
    const traceRow = record.trace.find((row) => row.requirementId === id)
    // THE EVIDENCE GUARD DECIDES FIRST: a proven or violated requirement, or one whose trace
    // recorded evidence, is the proof the initiative delete already refuses to drop. The orphaned
    // cases below stay information; this refusal happens before the board closes or cases are
    // marked, so a refused delete leaves every component as it was.
    if (carriesEvidence([requirement], traceRow === undefined ? [] : [traceRow])) {
      return {
        ok: false,
        code: 'requirement_has_evidence',
        currentRev: record.rev,
        requirementId: id,
        message: 'requirement "' + id + '" carries a proven status or recorded evidence; the initiative delete refuses the same proof (initiative_has_evidence), because removing the row would delete it. Retire the requirement by status (deferred or rejected with a reason) instead.',
      }
    }
    const taskIds = [...new Set((traceRow?.tasks ?? []).map((task) => asString(task.taskId)).filter((taskId) => taskId !== ''))]
    const caseIds = [...new Set((traceRow?.tasks ?? [])
      .flatMap((task) => (Array.isArray(task.evidence) ? task.evidence : []))
      .map((entry) => asString(entry?.caseId))
      .filter((caseId) => caseId !== ''))]
    const closeTask = typeof input.closeTask === 'function' ? input.closeTask : null
    if (taskIds.length > 0 && closeTask === null) {
      return {
        ok: false,
        code: 'board_door_required',
        currentRev: record.rev,
        tasks: taskIds,
        message: 'requirement "' + id + '" is traced to ' + taskIds.length + ' task(s) (' + taskIds.join(', ') + '); close each through the taskboard first and pass closeTask - this writer does not edit another component\'s rows',
      }
    }
    // THE BOARD CLOSES ITS OWN ROWS FIRST.
    const closedTasks = []
    for (const taskId of taskIds) {
      const closed = closeTask(taskId, { initiative, requirementId: id })
      if (closed?.ok !== true) {
        return {
          ok: false,
          code: 'board_close_failed',
          currentRev: record.rev,
          taskId,
          closedTasks,
          message: 'the taskboard refused to close "' + taskId + '" (' + asString(closed?.code) + ': ' + asString(closed?.message) + '); nothing was deleted',
        }
      }
      closedTasks.push(taskId)
    }
    // THE CASE LIBRARY MARKS ITS OWN CASES; THE RECORD ONLY REPORTS THEM.
    const orphanCase = typeof input.orphanCase === 'function' ? input.orphanCase : null
    const orphanedCases = []
    const orphanErrors = []
    for (const caseId of caseIds) {
      if (orphanCase === null) {
        orphanedCases.push({ caseId, marked: false, reason: 'the case adapter was not passed, so nothing in docs/cases was touched' })
        continue
      }
      try {
        const marked = orphanCase(caseId, { initiative, requirementId: id })
        if (marked?.ok === true) orphanedCases.push({ caseId, marked: true })
        else {
          orphanedCases.push({ caseId, marked: false })
          orphanErrors.push({ caseId, code: asString(marked?.code) || 'refused', message: asString(marked?.message) })
        }
      } catch (error) {
        orphanedCases.push({ caseId, marked: false })
        orphanErrors.push({ caseId, code: 'threw', message: String(error).slice(0, 200) })
      }
    }
    // THE RECORD REMOVES ITS OWN REQUIREMENT AND ITS TRACE ROW.
    const now = timestamp()
    const next = JSON.parse(JSON.stringify(record))
    next.requirements = record.requirements.filter((row) => row.id !== id)
    next.trace = record.trace.filter((row) => row.requirementId !== id)
    // NO ROW MAY POINT AT A REQUIREMENT THAT IS GONE: a decision that named it loses the link,
    // and a pending impact that described it is dropped with the row it described.
    next.decisions = record.decisions.map((decision) => ({
      ...decision,
      requirementIds: (Array.isArray(decision.requirementIds) ? decision.requirementIds : []).filter((requirementId) => requirementId !== id),
    }))
    next.pendingImpacts = (record.pendingImpacts ?? [])
      .filter((impact) => asString(impact?.requirementId) !== id)
      .map((impact) => (plainObject(impact?.affected)
        ? { ...impact, affected: { ...impact.affected, requirementIds: (Array.isArray(impact.affected.requirementIds) ? impact.affected.requirementIds : []).filter((requirementId) => requirementId !== id) } }
        : impact))
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'human'
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'human',
      action: 'delete-requirement',
      status: record.status,
      summary: 'deleted requirement ' + id + ': ' + reason,
    }].slice(-historyLimit)
    const validation = validateStrict(next)
    if (!validation.ok) {
      return {
        ok: false,
        code: 'invalid_record',
        currentRev: record.rev,
        findings: validation.findings,
        message: 'removing "' + id + '" would leave ' + validation.findings.length + ' finding(s); first: ' + validation.findings[0].path + ': ' + validation.findings[0].message,
      }
    }
    next.fingerprint = fingerprintOf(next)
    write(loaded.path, next)
    // THE TOMBSTONE, in the same file and envelope as the initiative removal.
    let tombstoneWritten = true
    let tombstoneError
    try {
      appendFileSync(join(storeDir(cwd), '.removed.jsonl'), JSON.stringify({ at: now, by: 'human', reason, initiative, rev: next.rev, requirementId: id, requirement, tasks: taskIds, cases: caseIds }) + '\n')
    } catch (error) {
      tombstoneWritten = false
      tombstoneError = error.message
    }
    // THE PLAN TOMBSTONE IS THE STATE CORE'S, through its own door: this store writes no state file.
    const journal = typeof input.journal === 'function' ? input.journal : null
    let journaled = false
    let journalError
    if (journal !== null) {
      try {
        journaled = journal({ kind: 'requirement-removed', initiative, requirementId: id, rev: next.rev, reason, at: now }) === true
      } catch (error) {
        journalError = error.message
      }
    }
    return {
      ok: true,
      initiative,
      rev: next.rev,
      requirementId: id,
      tombstone: '.removed.jsonl',
      tombstoneWritten,
      ...(tombstoneError === undefined ? {} : { tombstoneError }),
      closedTasks,
      orphanedCases,
      ...(orphanErrors.length === 0 ? {} : { orphanErrors }),
      journaled,
      ...(journalError === undefined ? {} : { journalError }),
    }
  }

  /** One clarity observation: an address and the owner's verbatim quote; no record is edited. */
  const claritySignal = (cwd, input = {}) => {
    const address = asString(input.address).trim()
    if (address === '') return { ok: false, code: 'clarity_address_required', message: 'clarity needs the record address (file path or requirement id)' }
    const quote = asString(input.quote).trim()
    if (quote === '') return { ok: false, code: 'clarity_quote_required', message: 'clarity needs the owner\'s verbatim quote; the signal is an observation, not a summary' }
    const event = { at: timestamp(), kind: 'clarity', address, quote, by: asString(input.by) || 'owner' }
    mkdirSync(join(cwd, 'state'), { recursive: true })
    appendFileSync(join(cwd, CLARITY_JOURNAL), JSON.stringify(event) + '\n')
    return { ok: true, event }
  }

  const check = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" in ${storeDir(cwd)}` }
    const described = describe(loaded.record, loaded.fingerprint, loaded.unknownKeys)
    const forCompletion = input.forCompletion === true
    const findings = forCompletion ? [...described.check.findings, ...described.completion.findings] : described.check.findings
    return {
      ok: forCompletion ? described.completion.ok : described.check.ok,
      initiative,
      rev: described.rev,
      status: described.status,
      fingerprintMatches: described.fingerprintMatches,
      stale: described.stale,
      findings,
      readiness: described.check,
      check: described.check,
      completion: described.completion,
    }
  }

  const impact = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: loaded.code === 'malformed' ? 'analysis_required' : loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" to receive an impact` }
    const record = loaded.record
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) return { ok: false, code: 'fingerprint_mismatch', currentRev: record.rev, message: `the Analysis Record "${initiative}" was edited outside analysis_upsert; repair it before recording an impact` }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: `analysis_impact needs the expectedRev it read (current rev ${record.rev})` }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: `expected rev ${input.expectedRev}, the record is at rev ${record.rev}` }
    const change = asString(input.change)
    if (change === '') return { ok: false, code: 'needs_change', message: 'analysis_impact needs the change it is asking about' }
    const kind = asString(input.kind) || 'requirement'
    if (!['requirement', 'process', 'component', 'contract', 'data', 'invariant', 'architecture', 'design'].includes(kind)) {
      return { ok: false, code: 'invalid_kind', message: `kind must be requirement, process, component, contract, data, invariant, architecture or design; got ${JSON.stringify(kind)}` }
    }
    const requirementId = asString(input.requirementId)
    if (requirementId !== '' && !record.requirements.some((requirement) => requirement.id === requirementId)) {
      return { ok: false, code: 'analysis_required', message: `the record has no requirement "${requirementId}"` }
    }
    const targetId = asString(input.targetId)
    const affected = affectedOf(record, { kind, requirementId, targetId })
    const now = timestamp()
    const next = JSON.parse(JSON.stringify(record))
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'agent'
    next.status = record.status === 'ready' || record.status === 'completed' ? 'draft' : record.status
    const entry = {
      id: `impact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: now,
      source: 'analysis_impact',
      // The agent asked what this change affects; the reopening is execution state it may close.
      by: 'agent',
      kind,
      requirementId,
      targetId,
      change,
      status: 'pending',
      affected,
    }
    next.pendingImpacts = [...record.pendingImpacts, entry]
    next.fingerprint = fingerprintOf(next)
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'agent',
      action: 'impact',
      status: next.status,
      summary: change,
    }].slice(-historyLimit)
    write(loaded.path, next)
    return {
      ok: true,
      code: 'analysis_stale',
      stale: true,
      initiative,
      rev: next.rev,
      impactId: entry.id,
      affected,
      status: next.status,
      message: `"${initiative}" is stale after: ${change}; affected requirement(s): ${affected.requirementIds.join(', ') || 'all'}. Update the record and resolve the impact before delegating again.`,
    }
  }

  const linkTask = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const taskId = asString(input.taskId)
    const requirementIds = asStringArray(input.requirementIds)
    if (taskId === '') return { ok: false, code: 'invalid_task', message: 'linkTask needs a taskId' }
    if (requirementIds.length === 0) return { ok: false, code: 'analysis_required', message: 'linkTask needs at least one requirementId' }
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" to trace the task on` }
    const record = loaded.record
    if (Number.isSafeInteger(input.expectedRev) && input.expectedRev !== record.rev) {
      return { ok: false, code: 'stale', currentRev: record.rev, message: `linkTask read rev ${input.expectedRev}, the record is at rev ${record.rev}` }
    }
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" no longer matches its semantic fingerprint` }
    if (loaded.ambiguousOwnership === true) {
      return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" has unresolved legacy data ownership; resolve data[].ownerComponentId to one owner before linking a task` }
    }
    if (record.pendingImpacts.length > 0) return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" has ${record.pendingImpacts.length} unresolved impact(s)` }
    if (record.status !== 'ready') return { ok: false, code: 'analysis_required', message: `the Analysis Record "${initiative}" is ${record.status}, not ready` }
    const unavailable = requirementIds.filter((id) => {
      const status = record.requirements.find((requirement) => requirement.id === id)?.status
      return CLOSED_REQUIREMENT_STATUSES.has(status)
    })
    if (unavailable.length > 0) return { ok: false, code: 'analysis_required', message: `requirement ${unavailable.join(', ')} is closed by a recorded decision (deferred/withdrawn/superseded/rejected); reopen it before starting work` }
    const missing = requirementIds.filter((id) => !record.trace.some((row) => row.requirementId === id))
    if (missing.length > 0) return { ok: false, code: 'unresolved_trace', message: `the record has no trace row for ${missing.join(', ')}; update the trace before delegating` }
    const next = JSON.parse(JSON.stringify(record))
    const now = timestamp()
    for (const row of next.trace) {
      if (!requirementIds.includes(row.requirementId)) continue
      if (!row.tasks.some((task) => task.taskId === taskId)) {
        row.tasks.push({ taskId, role: asString(input.role), at: now, evidence: [] })
      }
    }
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'agent'
    // Linking a task is trace-only and moves no semantic bytes, so the stored fingerprint is
    // left exactly as written. Re-sealing it here would silently "migrate" a recognised legacy
    // record as a side effect of an operational link; semantic writes do that explicitly.
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'agent',
      action: 'link_task',
      status: next.status,
      summary: `${taskId} -> ${requirementIds.join(', ')}`,
    }].slice(-historyLimit)
    write(loaded.path, next)
    return { ok: true, rev: next.rev, linked: requirementIds, taskId }
  }

  /** Every record plus the raw text of the ones that could not be parsed. */
  const loadAll = (cwd) => {
    const path = storeDir(cwd)
    if (!existsSync(path)) return { records: [], malformed: [] }
    const records = []
    const malformed = []
    for (const name of readdirSync(path).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) continue
      // THE CLOSE-GUARD AND THE PROJECTIONS READ TOLERANTLY: a record written by a newer shape
      // must not make a task unclosable just because an old reader does not know one key.
      const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
      if (loaded.exists !== true) continue
      if (loaded.ok === true) {
        records.push({ initiative, record: loaded.record, fingerprint: loaded.fingerprint, ambiguousOwnership: loaded.ambiguousOwnership, unknownKeys: loaded.unknownKeys })
        continue
      }
      let text = ''
      try { text = readFileSync(loaded.path, 'utf8') } catch { text = '' }
      malformed.push({ initiative, path: loaded.path, code: loaded.code, message: loaded.message, text })
    }
    return { records, malformed }
  }

  /**
   * The evidence debt: every requirement that still owes proof, oldest first, and the most
   * recent closed task the trace names (when the caller passed `closedTaskIds`). This is the
   * ONE place the number is derived: the delegation gate, the state projections and the panel
   * read this response and never recount.
   *
   * DEBT (ARCH-STATUS-1) = unverified (including the legacy `planned`) + violated + deferred
   * whose expiresAt has passed. Excluded: proven, withdrawn, superseded, rejected and tier
   * `backlog`, plus a deferral whose deadline is still in the future. A deferral is VISIBLE at
   * all times; expiry returns it to the count without another write.
   */
  const debt = (cwd, input = {}) => {
    const { records } = loadAll(cwd)
    const items = []
    const nowMs = Date.now()
    let nextExpiryMs = null
    for (const { initiative, record } of records) {
      for (const [rank, requirement] of record.requirements.entries()) {
        // A DRAFT IS NOT OWED YET: the intake writes it for the owner to confirm, and the
        // projections promise it is not in the plan, the debt or the gates. Counting its
        // unverified status as debt made a fresh intake look like a regression.
        if (requirement.draft === true) continue
        if (tierOf(requirement) === 'backlog') continue
        const status = requirement.status
        let owed = false
        if (status === 'deferred') {
          const expires = Date.parse(asString(requirement.expiresAt))
          if (Number.isNaN(expires) || expires <= nowMs) owed = true
          else if (nextExpiryMs === null || expires < nextExpiryMs) nextExpiryMs = expires
        } else if (OPEN_REQUIREMENT_STATUSES.has(status) || status === 'violated') {
          owed = true
        }
        if (!owed) continue
        items.push({
          initiative,
          requirementId: requirement.id,
          text: requirement.text,
          createdAt: record.createdAt,
          status,
          tier: tierOf(requirement),
          ...(asString(requirement.expiresAt) === '' ? {} : { expiresAt: asString(requirement.expiresAt) }),
          rank,
        })
      }
    }
    // Oldest first; a record's requirements share its createdAt, so the record order is the
    // deterministic tie-break and the age is the record's own stored date, never a computed one.
    items.sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt))
      || left.initiative.localeCompare(right.initiative)
      || left.rank - right.rank)
    for (const item of items) delete item.rank

    const closed = new Set(asStringArray(input.closedTaskIds))
    let lastTracedClosure = null
    if (closed.size > 0) {
      for (const { initiative, record } of records) {
        for (const row of record.trace) {
          const requirement = record.requirements.find((entry) => entry.id === row.requirementId)
          for (const task of row.tasks) {
            if (!closed.has(task.taskId)) continue
            const candidate = {
              taskId: task.taskId,
              initiative,
              requirementId: row.requirementId,
              at: task.at,
              proved: row.status === 'proven' && requirement?.status === 'proven' && task.evidence.length > 0,
            }
            if (lastTracedClosure === null || String(candidate.at).localeCompare(String(lastTracedClosure.at)) > 0) {
              lastTracedClosure = candidate
            }
          }
        }
      }
    }
    return {
      ok: true,
      count: items.length,
      threshold: DEBT_THRESHOLD,
      items,
      lastTracedClosure,
      // The next deadline at which the number changes without a write. The projection owner
      // schedules one refresh at that instant and none in between.
      nextExpiry: nextExpiryMs === null ? null : new Date(nextExpiryMs).toISOString(),
    }
  }

  /**
   * The deterministic fingerprint of the bytes a case names: its surface files, sorted.
   *
   * This is the EXISTING tree fingerprint the case library already records (and the
   * independence gate already compares with the workspace). The build/start event with the
   * hash of the build actually running arrives with ARCH-DRIFT-1 (B2); until then the evidence
   * names `kind: 'tree'` and this hash, not an invented source.
   */
  // THE COMPONENT MAY BE A DIRECTORY (CT-SURFACE): the tree hash is the case library's rule, so a
  // change under `plugins/analysis/` invalidates the run exactly as that library says it does.
  const fileHashOf = (cwd, path) => surfaceHashOf(cwd, path)

  const treeBuildOf = (caseRecord, artifact) => {
    // THE RUN'S OWN MEASUREMENT WINS (B10): the saved build or the complete set of hashes
    // recorded in run.json at the moment the command executed, not the case's later view of
    // them. A run with an incomplete surface list is unknown here, so the LEGACY case-level
    // fallbacks below still belong to the analysis record alone.
    const measuredRun = runFingerprint(artifact)
    if (measuredRun !== null) {
      // THE EVIDENCE SHAPE IS build:{kind,hash}. A tree keeps the run's testHash and surface
      // files only for the caller's drift comparison; admitCloseRuns writes kind and hash into
      // the record, never the helper's whole object.
      return measuredRun.kind === 'tree'
        ? { kind: 'tree', hash: measuredRun.hash, testHash: measuredRun.testHash, surfaceFiles: measuredRun.surfaceFiles }
        : { kind: 'build', hash: measuredRun.hash }
    }
    const surfaces = (Array.isArray(caseRecord?.surfaceFiles) ? caseRecord.surfaceFiles : [])
      .filter((entry) => plainObject(entry) && asString(entry.path) !== '' && asString(entry.sha256) !== '')
      .map((entry) => ({ path: asString(entry.path), sha256: asString(entry.sha256) }))
      .sort((left, right) => left.path.localeCompare(right.path))
    if (surfaces.length > 0) {
      return { kind: 'tree', hash: createHash('sha256').update(JSON.stringify(surfaces)).digest('hex') }
    }
    const testHash = asString(caseRecord?.testHash)
    if (testHash === '') return undefined
    return { kind: 'tree', hash: createHash('sha256').update(testHash).digest('hex') }
  }

  const caseRecordOf = (cwd, caseId) => {
    try {
      const parsed = JSON.parse(readFileSync(resolve(cwd, 'docs', 'cases', `${caseId}.json`), 'utf8'))
      return plainObject(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  /**
   * Which run references a close may write as evidence for one requirement.
   *
   * A run is ADMISSIBLE when its case is active (a retired or quarantined case gives no new
   * evidence), belongs to this task, names a CURRENT criterion of the requirement, and the
   * run the case records is a passing green run whose artifact on disk agrees. A case that is
   * about this requirement but names no current criterion is a REFUSAL, not a skip: that is
   * the link the owner must repair (AC-4).
   */
  const admitCloseRuns = (cwd, { requirement, taskId, runs, requireIndependent = false, implementerPreset = '', siblingCriteria = new Set() }) => {
    const current = new Set(criteriaOf(requirement).map((criterion) => criterion.id))
    const entries = []
    const seen = new Set()
    // THE PROVENANCE VERDICT COMES FROM THE CASE LIBRARY, NEVER FROM THIS RECORD. `config.independence`
    // is the seam the adapter fills with `cases.runVerdict(cwd, {taskId, caseId, runId})`; the rule
    // lives in plugins/test-cases/lib/acceptance.mjs, and a composition without it answers "unknown",
    // which is not an independent run.
    const verdicts = new Map()
    const verdictOf = (caseId, runId) => {
      const key = `${caseId}|${runId}`
      if (verdicts.has(key)) return verdicts.get(key)
      let verdict
      if (typeof config.independence === 'function') {
        try {
          verdict = config.independence(cwd, { taskId, caseId, runId, ...(implementerPreset === '' ? {} : { implementerPreset }) })
        } catch {
          verdict = undefined
        }
      }
      const answer = plainObject(verdict) && verdict.ok !== false
        ? verdict
        : { ok: true, independent: false, code: 'independent_evidence_required' }
      verdicts.set(key, answer)
      return answer
    }
    // WHY A NAMED RUN WAS NOT ADMITTED. A caller that named a run has to learn what the record
    // saw - a re-run, the task link, the basis - not a generic "no proofRun is independent".
    const refused = []
    for (const run of Array.isArray(runs) ? runs : []) {
      if (!plainObject(run)) {
        refused.push('a run reference that is not an object')
        continue
      }
      const caseId = asString(run.caseId)
      const runId = asString(run.runId)
      if (caseId === '' || runId === '') {
        refused.push('a run reference without caseId and runId')
        continue
      }
      const caseRecord = caseRecordOf(cwd, caseId)
      if (caseRecord === null || asString(caseRecord.id) !== caseId) {
        refused.push(`case "${caseId}" is not in docs/cases`)
        continue
      }
      if (!ACTIVE_CASE_STATUSES.has(asString(caseRecord.status))) {
        refused.push(`case "${caseId}" is ${asString(caseRecord.status) || 'without a status'}, not active or verified`)
        continue
      }
      const criterionId = asString(caseRecord.criterionId)
      // THE CASE MEASURED THE CRITERIA, NOT THE CALLER. coveredCriterionIds is what the case
      // record declares; a caller-supplied set cannot widen a one-criterion case to a proof.
      const measured = Array.isArray(caseRecord.coveredCriterionIds)
        ? asStringArray(caseRecord.coveredCriterionIds)
        : criterionId === '' ? [] : [criterionId]
      const covered = measured.length > 0 ? measured : criterionId === '' ? [] : [criterionId]
      const namesThisRequirement = current.has(criterionId) || covered.some((id) => current.has(id))
      const linkedTask = asString(caseRecord.linkedTaskId)
      // THE CASE MAY NAME THE REQUIREMENT'S CRITERION IN coveredCriterionIds while its primary
      // criterionId belongs to another requirement. criterionId stays the first for old readers;
      // any named covered criterion admits the run (the taskboard already reads both fields).
      if (!namesThisRequirement) {
        // A CASE LINKED TO THIS TASK MAY PROVE A SIBLING REQUIREMENT. One task is often traced to
        // several requirements, and its close carries one run per requirement; the run for R-2
        // names no R-1 criterion and is not a broken link. Skip it here and let R-2's own run prove
        // R-2; refuse only a case that names no criterion of ANY requirement of this task.
        if (linkedTask !== taskId) {
          refused.push(`case "${caseId}" names no criterion of "${requirement.id}" and is linked to task "${linkedTask || 'none'}", not "${taskId}"`)
          continue
        }
        if (siblingCriteria.has(criterionId) || covered.some((id) => siblingCriteria.has(id))) {
          refused.push(`case "${caseId}" measures a sibling requirement, not "${requirement.id}"`)
          continue
        }
        return {
          entries,
          refused,
          fatal: {
            ok: false,
            code: 'case_criterion_required',
            message: `case "${caseId}" names no current criterion of requirement "${requirement.id}" (current: ${[...current].join(', ')}); a case that is not linked to a criterion cannot write evidence`,
          },
          provenEntry: null,
        }
      }
      if (linkedTask !== '' && linkedTask !== taskId) {
        refused.push(`case "${caseId}" is linked to task "${linkedTask}", not "${taskId}"`)
        continue
      }
      const runRow = (Array.isArray(caseRecord.runs) ? caseRecord.runs : [])
        .find((entry) => plainObject(entry) && asString(entry.runId) === runId)
      if (runRow === undefined || asString(runRow.mode) !== 'green') {
        refused.push(`case "${caseId}" has no green run "${runId}"`)
        continue
      }
      let artifact
      try {
        artifact = JSON.parse(readFileSync(resolve(cwd, 'docs', 'cases', 'runs', caseId, runId, 'run.json'), 'utf8'))
      } catch {
        refused.push(`run "${runId}" of case "${caseId}" has no run.json artifact`)
        continue
      }
      if (!plainObject(artifact) || asString(artifact.runId) !== runId) {
        refused.push(`run "${runId}" of case "${caseId}" has an artifact that names another run`)
        continue
      }
      const finishedAt = asString(artifact.at) || asString(runRow.at)
      if (finishedAt === '' || Number.isNaN(Date.parse(finishedAt))) {
        refused.push(`run "${runId}" of case "${caseId}" records no usable timestamp`)
        continue
      }
      const build = treeBuildOf(caseRecord, artifact)
      // THE BYTES MUST STILL BE THE ONES THE RUN MEASURED. A code or test file that changed
      // between the run and the close makes the evidence inadmissible instead of silently green.
      if (build !== undefined && Array.isArray(build.surfaceFiles)) {
        const drifted = build.testHash === undefined || build.testHash === null
          || build.surfaceFiles.some((entry) => fileHashOf(cwd, entry.path) !== entry.sha256)
        if (drifted) {
          return { entries, refused, fatal: { ok: false, code: 'evidence_drift', message: `case "${caseId}" run "${runId}" measures bytes that changed before this close; re-run the case against the current tree` }, provenEntry: null, violatedEntry: null }
        }
      }
      if (artifact.exitCode !== 0 || artifact.passed !== true) {
        // A live green-mode run that FAILED is a measured refusal of the criterion: it makes the
        // requirement violated, never proven and never a silent skip.
        if (namesThisRequirement && build !== undefined) {
          entries.push({ caseRecord, evidence: { runId, build: { kind: build.kind, hash: build.hash }, finishedAt, exitCode: artifact.exitCode, caseId, coveredCriterionIds: covered } })
        }
        continue
      }
      if (build === undefined) {
        refused.push(`run "${runId}" of case "${caseId}" records no build or surface hashes`)
        continue
      }
      // SELF-CHECK AND UNKNOWN PROVENANCE ARE NOT EVIDENCE (CT-INDEPENDENCE). Such a run is not
      // written to the trace at all, so it cannot prove the requirement later either.
      if (requireIndependent) {
        const verdict = verdictOf(caseId, runId)
        if (verdict.independent !== true) {
          const codes = [...new Set([verdict.code, ...(Array.isArray(verdict.reasons) ? verdict.reasons : [])].filter((code) => typeof code === 'string' && code !== ''))]
          refused.push(`run "${runId}" of case "${caseId}" is not independent evidence (${codes.join(', ') || 'unknown provenance'})`)
          continue
        }
      }
      const key = `${caseId}|${runId}`
      if (seen.has(key)) continue
      seen.add(key)
      entries.push({
        caseRecord,
        evidence: {
          runId,
          build: { kind: build.kind, hash: build.hash },
          finishedAt,
          exitCode: 0,
          caseId,
          coveredCriterionIds: covered,
        },
      })
    }
    // ONE run must cover EVERY current criterion, and its case must carry the control refusal
    // measured on the previous version. Two partial runs never add up to a proof.
    let provenEntry = null
    for (const entry of entries) {
      if (entry.evidence.exitCode !== 0) continue
      const covered = new Set(entry.evidence.coveredCriterionIds)
      const absent = [...current].filter((id) => !covered.has(id))
      if (absent.length > 0) {
        refused.push(`run "${entry.evidence.runId}" covers ${covered.size} criterion(s) of this requirement and not ${absent.join(', ')}`)
        continue
      }
      if (!plainObject(entry.caseRecord.redFirst)) {
        refused.push(`case "${entry.evidence.caseId}" records no control refusal on the wrong product (redFirst)`)
        continue
      }
      // A PROOF NEEDS A BASIS THE RECORD CAN ACT ON (CT-AUTHORITY): an independent run over an
      // unapproved proposal proves nothing, and a legacy quote stays unknown authorship.
      if (requireIndependent) {
        const authority = authorityOf(requirement, { cwd, resolveMessage: (row, message) => resolveAuthorityMessage(cwd, row, message) })
        if (authority.approved !== true) {
          refused.push(`requirement "${requirement.id}" has no basis the record can act on (${authority.code ?? 'authority_missing'}), so an independent run over it proves nothing`)
          continue
        }
      }
      provenEntry = entry
      break
    }
    const violatedEntry = entries.find((entry) => entry.evidence.exitCode !== 0) ?? null
    return { entries, fatal: undefined, provenEntry, violatedEntry, refused }
  }

  /** Push one admitted evidence object onto the trace task that carries the requirement, once. */
  const attachEvidence = (record, requirementId, taskId, evidence) => {
    for (const row of record.trace) {
      if (row.requirementId !== requirementId) continue
      for (const task of row.tasks) {
        if (task.taskId !== taskId) continue
        const duplicate = task.evidence.some((existing) => plainObject(existing)
          && asString(existing.caseId) === asString(evidence.caseId)
          && asString(existing.runId) === asString(evidence.runId))
        if (!duplicate) task.evidence.push(evidence)
      }
    }
  }

  /**
   * CT-INDEPENDENCE: the direct door. `proofRuns: [{requirementId, taskId, caseId, runId}]` NAMES
   * the requirement each run proves and asks the SAME admission a close asks - an admissible
   * independent run with its control refusal on the wrong product, covering every current
   * criterion, on a task already traced to the requirement, over a basis the record can act on.
   * The evidence and the status are written in the one revision. Anything else is
   * `independent_evidence_required` with the reason the record saw, and no byte of the record
   * changes; a waiver cannot carry this transition, and a proofRun that proves nothing is never
   * answered with `ok`.
   */
  const applyProofRuns = (cwd, current, next, refs, exists, implementerPreset = '') => {
    const previous = requirementMap(current.requirements)
    const list = Array.isArray(refs) ? refs.filter((entry) => plainObject(entry)) : []
    // A PROOFRUN IS THE TRANSITION, NOT A SECOND FIELD THE CALLER MUST ALSO SET. The reference
    // names the requirement it proves, so a requirement still open becomes the transition here;
    // the status in the patch is a consequence of the run, never the evidence for it.
    for (const id of new Set(list.map((entry) => asString(entry.requirementId)).filter((id) => id !== ''))) {
      const requirement = next.requirements.find((entry) => entry.id === id)
      if (requirement === undefined) {
        return { ok: false, code: 'independent_evidence_required', message: `a proofRun names requirement "${id}", which this record does not hold` }
      }
      if (requirement.status === 'proven') continue
      if (!OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
        return { ok: false, code: 'independent_evidence_required', message: `requirement "${id}" is ${requirement.status}; only an open requirement is proven by a run (reopen it first)` }
      }
      requirement.status = 'proven'
    }
    const transitions = next.requirements.filter((requirement) => requirement.status === 'proven'
      && (!exists || previous.get(requirement.id)?.status !== 'proven'))
    if (transitions.length === 0) return { ok: true, proven: [] }
    const chosen = []
    for (const requirement of transitions) {
      const wanted = list.filter((entry) => asString(entry.requirementId) === requirement.id)
      if (wanted.length === 0) {
        return { ok: false, code: 'independent_evidence_required', message: `requirement "${requirement.id}" cannot be marked proven by this write: pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run; a status alone is not evidence` }
      }
      let picked
      let refused = []
      for (const ref of wanted) {
        const taskId = asString(ref.taskId)
        const traced = next.trace.some((row) => row.requirementId === requirement.id && row.tasks.some((task) => task.taskId === taskId))
        if (taskId === '' || !traced) {
          return { ok: false, code: 'independent_evidence_required', message: `proof run ${asString(ref.caseId)}/${asString(ref.runId)} for "${requirement.id}" names task "${taskId}", which is not traced to that requirement; attach the task first` }
        }
        const admitted = admitCloseRuns(cwd, {
          requirement,
          taskId,
          runs: [{ caseId: ref.caseId, runId: ref.runId }],
          requireIndependent: true,
          ...(implementerPreset === '' ? {} : { implementerPreset }),
        })
        if (admitted.fatal !== undefined) return admitted.fatal
        if (admitted.provenEntry !== null) {
          picked = { taskId, entry: admitted.provenEntry }
          break
        }
        refused = [...refused, ...admitted.refused]
      }
      if (picked === undefined) {
        return { ok: false, code: 'independent_evidence_required', message: `requirement "${requirement.id}" cannot be marked proven: ${refused[0] ?? 'no proofRun names an independent measured green run with its control refusal on the wrong product covering every current criterion; self-check and unknown provenance are not evidence'}` }
      }
      chosen.push({ requirement, ...picked })
    }
    for (const { requirement, taskId, entry } of chosen) {
      attachEvidence(next, requirement.id, taskId, entry.evidence)
      requirement.status = 'proven'
      requirement.build = { ...entry.evidence.build }
      requirement.provenAt = entry.evidence.finishedAt
      requirement.criteriaHash = requirementCriteriaHash(requirement)
      for (const row of next.trace) if (row.requirementId === requirement.id) row.status = 'proven'
    }
    return { ok: true, proven: chosen.map((entry) => entry.requirement.id) }
  }

  /**
   * Write the evidence a close carries into trace[].tasks[].evidence — the ONLY writer of that
   * field (ARCH-EVIDENCE-1). The taskboard passes run references, never text; a run it cannot
   * admit is not written and proves nothing, and a case with no link to a current criterion
   * refuses the close. A repeat is idempotent by (requirement, task, caseId, runId).
   *
   * `dryRun: true` answers the same refusals without writing, so the board can ask before it
   * changes a row and a refused close writes nothing.
   */
  const recordEvidence = (cwd, input = {}) => {
    const taskId = asString(input.taskId)
    if (taskId === '') return { ok: false, code: 'invalid_task', message: 'recordEvidence needs the task id whose close carries the runs' }
    const runs = Array.isArray(input.runs) ? input.runs.filter((run) => plainObject(run)) : []
    if (runs.length === 0) return { ok: true, written: 0, proven: [], entries: [], dryRun: input.dryRun === true }
    const dryRun = input.dryRun === true
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (!entry.text.includes(taskId)) continue
      return { ok: false, code: 'analysis_stale', message: `task "${taskId}" may be traced in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before writing evidence` }
    }
    const written = []
    const proven = []
    const violated = []
    for (const { initiative, record, fingerprint } of records) {
      const targets = []
      record.trace.forEach((row, rowAt) => row.tasks.forEach((task, taskAt) => {
        if (task.taskId === taskId) targets.push({ rowAt, taskAt })
      }))
      if (targets.length === 0) continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `task "${taskId}" is traced to "${initiative}", whose record was edited outside analysis_upsert; repair it before writing evidence` }
      }
      const next = JSON.parse(JSON.stringify(record))
      let changed = false
      const siblingCriteria = new Set()
      for (const row of next.trace) {
        if (!Array.isArray(row.tasks) || !row.tasks.some((entry) => entry.taskId === taskId)) continue
        const sibling = next.requirements.find((candidate) => candidate.id === row.requirementId)
        if (sibling !== undefined) for (const criterion of criteriaOf(sibling)) siblingCriteria.add(criterion.id)
      }
      for (const { rowAt, taskAt } of targets) {
        const row = next.trace[rowAt]
        const task = row.tasks[taskAt]
        const requirement = next.requirements.find((entry) => entry.id === row.requirementId)
        if (requirement === undefined) continue
        // A CLOSE WRITES ONLY PROVENANCE-BACKED RUNS (CT-INDEPENDENCE): the taskboard names the
        // recorded implementer of the task, the case library answers on this exact run. A
        // self-check or an unknown run is neither an admission nor a refusal of the close.
        const admitted = admitCloseRuns(cwd, {
          requirement,
          taskId,
          runs,
          siblingCriteria,
          requireIndependent: true,
          ...(asString(input.implementerPreset) === '' ? {} : { implementerPreset: asString(input.implementerPreset) }),
        })
        if (admitted.fatal !== undefined) return admitted.fatal
        for (const entry of admitted.entries) {
          const duplicate = task.evidence.some((existing) => plainObject(existing)
            && asString(existing.caseId) === entry.evidence.caseId
            && asString(existing.runId) === entry.evidence.runId)
          if (duplicate) continue
          task.evidence.push(entry.evidence)
          written.push({ initiative, requirementId: requirement.id, caseId: entry.evidence.caseId, runId: entry.evidence.runId, exitCode: entry.evidence.exitCode })
          changed = true
        }
        if (admitted.violatedEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          requirement.status = 'violated'
          requirement.build = { ...admitted.violatedEntry.evidence.build }
          requirement.criteriaHash = requirementCriteriaHash(requirement)
          // THE TRACE ROW KEEPS A LEGAL WORK STATUS. Its vocabulary is planned|in_progress|proven|
          // deferred|rejected: a measured late refusal is the REQUIREMENT's outcome (status
          // "violated"), and the failing evidence entry (exitCode != 0, with its runId) is what
          // tells it from a control refusal or a run that never started and wrote no entry.
          violated.push(`${initiative}/${requirement.id}`)
          changed = true
        } else if (admitted.provenEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          requirement.status = 'proven'
          requirement.build = { ...admitted.provenEntry.evidence.build }
          requirement.provenAt = admitted.provenEntry.evidence.finishedAt
          requirement.criteriaHash = requirementCriteriaHash(requirement)
          row.status = 'proven'
          proven.push(`${initiative}/${requirement.id}`)
          changed = true
        }
        // A RUN THAT MEASURED THE WHOLE REQUIREMENT AND STILL DID NOT PROVE IT IS NOT A QUIET
        // SUCCESS. The record accepted it as evidence, so the close looked like proof; the caller
        // now hears why it cannot promote the requirement (a basis without an approval, a case
        // without the wrong-product control) instead of a close that passed with it still open.
        // A PARTIAL run keeps the old contract: it is evidence the case measured, and only the
        // taskboard's coverage gate decides whether the task may close on it.
        if (admitted.provenEntry === null && admitted.violatedEntry === null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          const current = new Set(criteriaOf(requirement).map((criterion) => criterion.id))
          const green = admitted.entries.find((entry) => entry.evidence.exitCode === 0
            && [...current].every((id) => new Set(entry.evidence.coveredCriterionIds).has(id)))
          if (green !== undefined) {
            return {
              ok: false,
              code: 'independent_evidence_required',
              ...(dryRun ? { dryRun: true } : {}),
              message: `task "${taskId}" carries ${green.evidence.caseId}/${green.evidence.runId}, which measures every criterion of "${initiative}/${requirement.id}", but the record cannot prove the requirement with it: ${admitted.refused[0] ?? 'no admissible proof'}`,
            }
          }
        }
      }
      if (!changed) continue
      const now = timestamp()
      next.rev = record.rev + 1
      next.updatedAt = now
      next.updatedBy = 'agent'
      next.fingerprint = fingerprintOf(next)
      next.history = [...next.history, {
        revision: next.rev,
        at: now,
        editedBy: 'agent',
        action: 'evidence',
        status: next.status,
        summary: `evidence: ${written.map((entry) => `${entry.caseId}/${entry.runId} -> ${entry.requirementId}${entry.exitCode === 0 ? '' : ' (failed)'}`).join(', ') || 'no new run'}${proven.length === 0 ? '' : `; proven: ${proven.join(', ')}`}${violated.length === 0 ? '' : `; violated: ${violated.join(', ')}`}`,
      }].slice(-historyLimit)
      if (!dryRun) write(recordPath(cwd, initiative), next)
    }
    return { ok: true, dryRun, written: written.length, proven, violated, entries: written }
  }

  /**
   * Can `task_close` accept this task? A traced task may close only when the record is
   * completed, the requirement is proven with evidence, the requirement is explicitly
   * deferred/withdrawn/superseded, the close carries one admissible run that proves it, or
   * another open task still carries the unproven requirement (this is not the last
   * outstanding task). Untraced tasks (L0, read-only, legacy) are allowed.
   */
  const taskCloseRefusal = (cwd, taskId, options = {}) => {
    const id = asString(taskId)
    if (id === '') return { ok: false, code: 'invalid_task', message: 'task_close needs a task id the Analysis Record can be checked against' }
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (entry.text.includes(id)) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" may be traced in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before closing the task` }
      }
    }
    const closing = asStringArray(options.closingIds)
    const closingIds = new Set(closing.length > 0 ? closing : [id])
    const isOpenTask = typeof options.isOpenTask === 'function' ? options.isOpenTask : () => true
    // The runs the close carries. A close that PROVES the requirement is allowed to take the
    // last task out of review; one that does not is refused exactly as before.
    const runs = Array.isArray(options.runs) ? options.runs : []
    const found = []
    for (const { initiative, record, fingerprint, ambiguousOwnership } of records) {
      for (const row of record.trace) {
        const task = row.tasks.find((entry) => entry.taskId === id)
        if (task !== undefined) found.push({ initiative, record, fingerprint, ambiguousOwnership, row, task })
      }
    }
    if (found.length === 0) return { ok: true, traced: false }
    for (const { initiative, record, fingerprint, ambiguousOwnership, row, task } of found) {
      if (record.status === 'completed') continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", whose record was edited outside analysis_upsert; repair it before closing the task` }
      }
      if (ambiguousOwnership === true) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", whose legacy data ownership is ambiguous; resolve data[].ownerComponentId before closing the task` }
      }
      if (record.pendingImpacts.length > 0) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", which has ${record.pendingImpacts.length} unresolved impact(s); resolve them before closing the task` }
      }
      if (record.status !== 'ready') {
        return { ok: false, code: 'analysis_required', message: `task "${id}" is traced to "${initiative}", whose record is ${record.status}, not ready` }
      }
      const requirement = record.requirements.find((entry) => entry.id === row.requirementId)
      if (requirement === undefined) {
        return { ok: false, code: 'analysis_required', message: `task "${id}" is traced to a requirement that "${initiative}" no longer holds` }
      }
      // A DRAFT IS NOT AN OWNER REQUIREMENT (CT-WRITE / CT-AUTHORITY): it is the agent's proposal
      // waiting for the owner, with no basis the record can act on, so it can never be proven.
      // Holding its task in review would trap finished work behind a requirement the owner has
      // not taken up. A confirmed requirement keeps the last-task refusal below unchanged.
      if (requirement.draft === true) continue
      // Every criterion of every requirement this task is traced to, so a run for a sibling
      // requirement is skipped here instead of refusing the close (CT-INDEPENDENCE).
      const siblingCriteria = new Set()
      for (const entry of record.trace) {
        if (!Array.isArray(entry.tasks) || !entry.tasks.some((task) => task.taskId === id)) continue
        const sibling = record.requirements.find((candidate) => candidate.id === entry.requirementId)
        if (sibling !== undefined) for (const criterion of criteriaOf(sibling)) siblingCriteria.add(criterion.id)
      }
      // The close is judged against the runs it carries: an admissible full run changes the
      // requirement to proven in the same close, so the last-task refusal below must not fire
      // on the state BEFORE that write.
      const admitted = admitCloseRuns(cwd, { requirement, taskId: id, runs, siblingCriteria })
      if (admitted.fatal !== undefined) return admitted.fatal
      const provesNow = admitted.provenEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)
      if (CLOSED_REQUIREMENT_STATUSES.has(requirement.status) || provesNow) continue
      if (requirement.status !== 'proven') {
        const stillOpen = record.trace
          .filter((entry) => entry.requirementId === requirement.id)
          .flatMap((entry) => entry.tasks)
          .some((entry) => entry.taskId !== id && !closingIds.has(entry.taskId) && isOpenTask(entry.taskId))
        if (!stillOpen) {
          return { ok: false, code: 'analysis_incomplete', message: `task "${id}" is the last outstanding task for requirement "${requirement.id}" in "${initiative}", which is still ${requirement.status}; prove it with one admissible run or defer/withdraw it explicitly before closing the task` }
        }
        continue
      }
      // A PROVEN REQUIREMENT IS ALREADY PROVEN BY ANOTHER TASK. Closing an additional task does
      // not change the record's status and must not demand evidence this task never claimed; the
      // refusal stays for planned/unverified requirements below.
    }
    return { ok: true, traced: true, records: found.map((entry) => entry.initiative) }
  }

  /**
   * Can `update_goal action:"complete"` accept this goal? Only when every record that links
   * the goal (now or in its history) is completed. An unlinked goal is allowed.
   */
  const goalRefusal = (cwd, goalId) => {
    const id = asString(goalId)
    if (id === '') return { ok: true, linked: false }
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (entry.text.includes(id)) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" may be linked in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before completing the goal` }
      }
    }
    for (const { initiative, record, fingerprint, ambiguousOwnership } of records) {
      if (record.goalId !== id && !record.goalHistory.includes(id)) continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", whose record was edited outside analysis_upsert` }
      }
      if (ambiguousOwnership === true) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", whose legacy data ownership is ambiguous; resolve data[].ownerComponentId before completing the goal` }
      }
      if (record.pendingImpacts.length > 0) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", which has ${record.pendingImpacts.length} unresolved impact(s)` }
      }
      if (record.status !== 'completed') {
        const completion = completionOf(record, checkRecord(record, { fingerprintMatches: true }))
        return { ok: false, code: 'analysis_incomplete', message: `goal "${id}" is linked to "${initiative}", which is ${record.status} (${completion.counts.proven} proven, ${completion.counts.planned} planned); complete the analysis before completing the goal` }
      }
    }
    return { ok: true, linked: true }
  }

  /**
   * The delegation gate. Proportional by construction: L0 is answered before a record is
   * read; L1/L2 need a ready record whose requirements exist and whose semantic contents
   * have not moved.
   */
  const gate = (cwd, input = {}) => {
    const klass = input.changeClass
    // READ-ONLY WORK IS EXEMPT. A research/review/critic/gatherer child reads and reports; it
    // changes no product bytes, so it must not require the heavy document. The orchestrator
    // passes the resolved role and preset; an unrecognised name stays gated (fail closed). The
    // exemption is the composition, not the label: `gatherer` has no write or edit tool at all.
    const readOnly = new Set(['research', 'reviewer', 'gatherer'])
    const explicit = klass !== undefined
      || asString(input.initiative) !== ''
      || asStringArray(input.requirementIds).length > 0
      || input.architectureImpact === true
    // The exemption is the RESOLVED PRESET, never the role label: a write-capable preset
    // behind a read-only-sounding role is still gated. An explicit class/record opts in.
    if (readOnly.has(asString(input.preset).toLowerCase()) && !explicit) {
      return { ok: true, class: klass ?? 'L0', analysisRequired: false, readOnly: true, message: 'read-only preset: no Analysis Record is required' }
    }
    // A pre-existing task may be continued without retrofitting a record, but only through
    // an EXPLICIT legacyAttach:true declaration by the root. No timestamp is inferred.
    if (input.legacyAttach === true) {
      return { ok: true, class: 'legacy', analysisRequired: false, legacy: true, message: 'legacy task attach: no Analysis Record is required' }
    }
    if (klass === 'L0') return { ok: true, class: 'L0', analysisRequired: false, message: 'L0: a question or local fix needs no Analysis Record' }
    if (klass !== undefined && klass !== 'L1' && klass !== 'L2') {
      return { ok: false, code: 'analysis_required', message: `changeClass must be L0, L1 or L2; got ${JSON.stringify(klass)}` }
    }
    const effective = klass ?? 'L1'
    const initiative = asString(input.initiative)
    if (initiative === '') {
      return { ok: false, code: 'analysis_required', message: `an ${effective} delegation needs analysisId naming the Analysis Record in docs/analysis/ (L0 is the only class that skips it)` }
    }
    let normalized
    try {
      normalized = normalizedInitiative(initiative)
    } catch (error) {
      return { ok: false, code: 'analysis_required', message: error.message }
    }
    const loaded = load(cwd, normalized)
    if (!loaded.ok) return { ok: false, code: 'analysis_required', message: `the Analysis Record "${normalized}" is ${loaded.code}: ${loaded.message}` }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${normalized}" in ${storeDir(cwd)}; write one with analysis_upsert before delegating ${effective} work` }
    const record = loaded.record
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) {
      return { ok: false, code: 'analysis_stale', rev: record.rev, message: `the Analysis Record "${normalized}" no longer matches its semantic fingerprint; re-run analysis_upsert after inspecting the hand edit` }
    }
    // An older record may READ with ambiguous legacy ownership, but a delegation cannot start
    // against it: the canonical owner is unknown, so the gate fails closed until it is resolved.
    if (loaded.ambiguousOwnership === true) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        message: `the Analysis Record "${normalized}" has unresolved legacy data ownership (data without data[].ownerComponentId owned by several components); read is compatible, but resolve the canonical owner before delegating`,
      }
    }
    if (record.pendingImpacts.length > 0) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        findings: record.pendingImpacts.map((impact) => ({ code: 'pending_impact', severity: 'error', path: impact.id, message: impact.change })),
        message: `the Analysis Record "${normalized}" is stale: ${record.pendingImpacts.map((impact) => impact.change || impact.id).join('; ')}. Update it, call analysis_upsert with resolveImpacts, and try again.`,
      }
    }
    if (record.status !== 'ready') {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `the Analysis Record "${normalized}" is ${record.status}, not ready; an ${effective} delegation cannot start against it` }
    }
    const requirementIds = asStringArray(input.requirementIds)
    if (requirementIds.length === 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `an ${effective} delegation must name the requirementIds it implements; the Analysis Record holds ${record.requirements.map((requirement) => requirement.id).join(', ')}. Three exits: attach the work to one of those requirements (reqIds), record it as side work with a reason (chore:true with choreReason), or add a new requirement with capability and newRequirementWhy through analysis_upsert.` }
    }
    const known = new Set(record.requirements.map((requirement) => requirement.id))
    const unknown = requirementIds.filter((id) => !known.has(id))
    if (unknown.length > 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `the Analysis Record "${normalized}" has no requirement ${unknown.join(', ')}; add it and trace it before delegating` }
    }
    const unavailable = requirementIds.filter((id) => {
      const status = record.requirements.find((requirement) => requirement.id === id)?.status
      return CLOSED_REQUIREMENT_STATUSES.has(status)
    })
    if (unavailable.length > 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `requirement ${unavailable.join(', ')} is closed by a recorded decision in "${normalized}"; reopen it with analysis_upsert before delegating implementation` }
    }
    // A REQUIREMENT WITH MORE THAN TEN TRACED TASKS IS A SHELF, NOT A REQUIREMENT (OV-5). New
    // work attaches to a requirement whose capability it implements; one requirement collecting
    // every task is the abstraction the owner cannot see. The count is the record's own trace,
    // never the board: the board knows lifecycle rows and not which requirement they serve. The
    // refusal comes before any write, so no task row and no trace entry exist for it.
    const traced = new Map()
    for (const row of record.trace) {
      if (!requirementIds.includes(row.requirementId)) continue
      const tasks = Array.isArray(row.tasks) ? row.tasks : []
      for (const task of tasks) {
        const id = asString(task?.taskId)
        if (id === '') continue
        if (!traced.has(row.requirementId)) traced.set(row.requirementId, new Set())
        traced.get(row.requirementId).add(id)
      }
    }
    const overloaded = requirementIds
      .map((id) => ({ id, tasks: traced.has(id) ? traced.get(id).size : 0 }))
      .filter((entry) => entry.tasks > REQUIREMENT_TASK_LIMIT)
    if (overloaded.length > 0) {
      const named = overloaded.map((entry) => '"' + entry.id + '" (' + entry.tasks + ' traced tasks)').join(', ')
      const waiver = input.waiver
      if (waiver !== undefined) {
        const reason = waiver !== null && typeof waiver === 'object' ? asString(waiver.reason) : ''
        const by = waiver !== null && typeof waiver === 'object' ? asString(waiver.by).toLowerCase() : ''
        if (reason === '' || by !== 'human') {
          return { ok: false, code: 'waiver_required', rev: record.rev, requirements: overloaded, message: `requirement_task_limit is waived only with waiver {reason, by: "human"}; both fields are required and only the owner can waive, so no task was created` }
        }
      } else {
        return {
          ok: false,
          code: 'requirement_task_limit',
          rev: record.rev,
          requirements: overloaded,
          message: `requirement_task_limit: ${named} is over the limit of ${REQUIREMENT_TASK_LIMIT} traced tasks in "${normalized}", so a new task is not attached to it. Three exits: add a new requirement for this work (capability and newRequirementWhy through analysis_upsert), attach the task to a narrower requirement whose capability it implements, or ask the owner to waive this one delegation with waiver {reason, by: "human"}. No task was created and no child was started.`,
        }
      }
    }
    if (input.architectureImpact === true && record.architecture.components.length === 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `architectureImpact was declared but "${normalized}" names no component` }
    }
    const readiness = checkRecord(record, { fingerprintMatches: true })
    if (!readiness.ok) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        findings: readiness.findings,
        message: `the Analysis Record "${normalized}" is ready but no longer complete: ${readiness.findings.find((finding) => finding.severity === 'error')?.message ?? 'see findings'}`,
      }
    }
    return {
      ok: true,
      class: effective,
      analysisRequired: true,
      initiative: normalized,
      rev: record.rev,
      requirements: requirementIds.map((id) => record.requirements.find((requirement) => requirement.id === id)),
      designRef: record.designRef,
      check: readiness,
    }
  }

  /**
   * The D1 deferral migration (ARCH-STATUS-1): every existing deferral gets a deadline of the
   * deployment time + 14 days, and a must requirement is flagged for the owner's review. A
   * missing owner quote is NOT invented: `ownerReview: true` says the record still needs it.
   * This is a one-off transition, not a new deferral; it writes through the same atomic path
   * and is a no-op on a slice that holds no deferral.
   */
  const migrateDeferrals = (cwd, input = {}) => {
    const at = asString(input.at) || timestamp()
    if (Number.isNaN(Date.parse(at))) return { ok: false, code: 'invalid_time', message: `migration time must be an ISO timestamp, got ${JSON.stringify(input.at)}` }
    const expiresAt = new Date(Date.parse(at) + DEFERRAL_DAYS * 24 * 60 * 60 * 1000).toISOString()
    const dryRun = input.dryRun === true
    const { records, malformed } = loadAll(cwd)
    if (malformed.length > 0) {
      return { ok: false, code: 'analysis_stale', message: `the migration cannot read ${malformed.map((entry) => entry.initiative).join(', ')}; repair the record(s) before migrating` }
    }
    const changed = []
    for (const { initiative, record } of records) {
      const next = JSON.parse(JSON.stringify(record))
      let touched = false
      for (const requirement of next.requirements) {
        if (requirement.status !== 'deferred') continue
        let requirementChanged = false
        if (asString(requirement.expiresAt) === '') {
          requirement.expiresAt = expiresAt
          requirementChanged = true
        }
        if (tierOf(requirement) === 'must' && requirement.ownerReview !== true) {
          requirement.ownerReview = true
          requirementChanged = true
        }
        if (ownerQuoteOf(requirement) === '' || decidedByOf(requirement) !== 'owner') {
          if (requirement.ownerReview !== true) {
            requirement.ownerReview = true
            requirementChanged = true
          }
        }
        if (!requirementChanged) continue
        touched = true
        changed.push({
          initiative,
          requirementId: requirement.id,
          expiresAt: requirement.expiresAt,
          ownerReview: requirement.ownerReview === true,
          ...(ownerQuoteOf(requirement) === '' ? { quoteMissing: true } : {}),
        })
      }
      if (!touched) continue
      const now = timestamp()
      next.rev = record.rev + 1
      next.updatedAt = now
      next.updatedBy = 'agent'
      next.fingerprint = fingerprintOf(next)
      next.history = [...next.history, {
        revision: next.rev,
        at: now,
        editedBy: 'agent',
        action: 'deferral-migration',
        status: next.status,
        summary: `deferral migration: expiresAt ${expiresAt}; ${changed.filter((entry) => entry.initiative === initiative).length} requirement(s)`,
      }].slice(-historyLimit)
      if (!dryRun) write(recordPath(cwd, initiative), next)
    }
    return { ok: true, dryRun, at, expiresAt, changed }
  }

  /**
   * ONE ATOMIC REQUIREMENT CHANGE (ARCH-CHANGE-1 / B17). Text, criteria and status travel in a
   * single upsert with the owner's verbatim quote; the caller gets the impact report before the
   * write is acknowledged. If any validation or the upsert refuses, nothing is written.
   */
  const change = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    const quote = asString(input.ownerQuote).trim()
    if (quote === '') return { ok: false, code: 'owner_quote_required', message: 'a requirement change needs the owner\'s verbatim quote (ownerQuote)' }
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: 'analysis_required', message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" to change' }
    const record = loaded.record
    if ((loaded.fingerprint ?? { matches: false }).matches !== true) return { ok: false, code: 'fingerprint_mismatch', currentRev: record.rev, message: 'the record was edited outside analysis_upsert; repair it before a change' }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: 'analysis_change needs the expectedRev it read (current rev ' + record.rev + ')' }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + record.rev }
    const current = record.requirements.find((entry) => entry.id === requirementId)
    if (current === undefined) return { ok: false, code: 'analysis_required', message: 'the record has no requirement "' + requirementId + '"' }
    if (input.status === 'proven' || input.status === 'violated') return { ok: false, code: 'owner_status_forbidden', message: 'proven and violated are written by accepted runs, not by a hand change' }
    const oldCriteria = criteriaOf(current)
    const nextText = input.text === undefined ? current.text : asString(input.text)
    if (nextText.trim() === '') return { ok: false, code: 'text_required', message: 'the changed requirement text cannot be empty' }
    const nextCriteria = input.criteria === undefined ? oldCriteria : normalizeCriteria(input.criteria, 'criteria')
    const oldById = new Map(oldCriteria.map((criterion) => [criterion.id, criterion.text]))
    const newById = new Map(nextCriteria.map((criterion) => [criterion.id, criterion.text]))
    const gone = [...oldById.keys()].filter((id) => !newById.has(id) || newById.get(id) !== oldById.get(id)).sort()
    const criteriaChanged = gone.length > 0 || [...newById.keys()].some((id) => !oldById.has(id))
    const mode = input.mode === 'refactor' ? 'refactor' : input.mode === 'invariant' ? 'invariant' : 'change'
    let refactorReport = null
    let invariantReport = null
    if (mode === 'invariant') {
      // AN INVARIANT MIGRATION PROVES THE PROMISE STILL HOLDS (ARCH-MIGRATION-1 / B19): the
      // criterion set and its hash do not move, and the affected requirement has a MEASURED
      // green case before the migration starts. An empty library is a named refusal.
      if (criteriaChanged) {
        return { ok: false, code: 'invariant_criteria_changed', message: 'an invariant migration keeps the criterion set and criteriaHash: a changed criterion is a change, use mode change' }
      }
      const greenBefore = record.trace
        .filter((row) => row.requirementId === requirementId)
        .flatMap((row) => row.tasks.flatMap((task) => Array.isArray(task.evidence) ? task.evidence : []))
        .filter((entry) => plainObject(entry) && entry.exitCode === 0 && asString(entry.caseId) !== '')
      if (greenBefore.length === 0) {
        return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs a measured green case for the affected requirement before it starts; the library has none (run the case first)' }
      }
      invariantReport = { greenBefore: greenBefore.length, criteriaHash: criteriaHashOf(criteriaOf(current).map((criterion) => criterion.text)) }
    }

    if (mode === 'refactor') {
      // REFACTORING IS NOT RESPECIFICATION (ARCH-CHANGE-1 / B18): the criterion set must be
      // identical, and the requirement must have a green run before and a green run after.
      // A changed criterion is refused here; it belongs to the change (respecification) path.
      if (criteriaChanged) {
        return { ok: false, code: 'refactor_criteria_changed', message: 'refactoring keeps the criterion set: a changed criterion is a respecification, use mode change (analysis_change) with the owner quote' }
      }
      const traceRows = record.trace.filter((row) => row.requirementId === requirementId)
      const evidenceBefore = traceRows.flatMap((row) => row.tasks.flatMap((task) => Array.isArray(task.evidence) ? task.evidence : []))
        .filter((entry) => plainObject(entry) && entry.exitCode === 0)
      if (evidenceBefore.length === 0) {
        return { ok: false, code: 'refactor_green_before_required', message: 'refactoring needs a green case run recorded before the change; run the case first' }
      }
      const taskId = asString(input.taskId) || (traceRows.flatMap((row) => row.tasks).find((task) => Array.isArray(task.evidence) && task.evidence.length > 0)?.taskId ?? '')
      const afterRuns = Array.isArray(input.afterRuns) ? input.afterRuns.filter((run) => plainObject(run)) : []
      if (taskId === '' || afterRuns.length === 0) {
        return { ok: false, code: 'refactor_green_after_required', message: 'refactoring needs a green case run after the change: pass afterRuns [{caseId, runId, coveredCriterionIds}]' }
      }
      const admitted = admitCloseRuns(cwd, { requirement: current, taskId, runs: afterRuns })
      if (admitted.fatal !== undefined) return admitted.fatal
      const greenAfter = admitted.entries.filter((entry) => entry.evidence.exitCode === 0)
      if (greenAfter.length === 0) {
        return { ok: false, code: 'refactor_green_after_required', message: 'refactoring needs a passing green run after the change; the afterRuns did not admit a green run on the current bytes' }
      }
      refactorReport = { greenBefore: evidenceBefore.length, greenAfter: greenAfter.length, afterEvidence: greenAfter.map((entry) => entry.evidence) }
    }
    const affected = affectedOf(record, { kind: 'requirement', requirementId })
    const cases = []
    const runs = []
    for (const row of record.trace) {
      if (row.requirementId !== requirementId) continue
      for (const task of row.tasks) {
        for (const evidence of Array.isArray(task.evidence) ? task.evidence : []) {
          if (asString(evidence.caseId) !== '') cases.push(asString(evidence.caseId))
          if (asString(evidence.runId) !== '') runs.push(asString(evidence.runId))
          const covered = Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
          if (covered.some((id) => gone.includes(id))) cases.push(asString(evidence.caseId) + '#' + gone.find((id) => covered.includes(id)))
        }
      }
    }
    const next = JSON.parse(JSON.stringify(record))
    const requirement = next.requirements.find((entry) => entry.id === requirementId)
    requirement.text = nextText
    if (input.criteria !== undefined) {
      requirement.criteria = nextCriteria
      requirement.acceptance = nextCriteria.map((criterion) => criterion.text)
    }
    const nextStatus = criteriaChanged ? 'unverified' : (input.status === undefined ? current.status : input.status)
    requirement.status = nextStatus
    requirement.source = { by: 'owner', quote }
    if (criteriaChanged) {
      requirement.criteriaHash = requirementCriteriaHash(requirement)
      for (const row of next.trace) {
        if (row.requirementId !== requirementId) continue
        for (const task of row.tasks) {
          if (!Array.isArray(task.evidence)) continue
          task.evidence = task.evidence.filter((evidence) => {
            const covered = Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
            return !covered.some((id) => gone.includes(id))
          })
        }
      }
    }
    if (refactorReport !== null) {
      for (const row of next.trace) {
        if (row.requirementId !== requirementId) continue
        for (const task of row.tasks) {
          if (!Array.isArray(task.evidence)) continue
          for (const evidence of refactorReport.afterEvidence) {
            if (task.evidence.some((existing) => asString(existing?.caseId) === evidence.caseId && asString(existing?.runId) === evidence.runId)) continue
            task.evidence.push(evidence)
          }
        }
      }
    }
    const written = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: next.requirements, trace: next.trace },
      by: 'human',
    })
    if (written?.ok === false) return written
    return {
      ok: true,
      rev: written.rev,
      requirementId,
      status: nextStatus,
      mode,
      ...(refactorReport === null ? {} : { greenBefore: refactorReport.greenBefore, greenAfter: refactorReport.greenAfter }),
      ...(invariantReport === null ? {} : { invariant: invariantReport }),
      impact: {
        mode,
        criteriaChanged,
        requirementIds: affected.requirementIds,
        taskIds: affected.taskIds,
        caseIds: [...new Set(cases)].sort(),
        runIds: [...new Set(runs)].sort(),
        changedCriteria: gone,
        invalidatedCases: [...new Set(cases.filter((entry) => entry.includes('#')))].sort(),
        willBecomeUnverified: criteriaChanged ? [requirementId] : [],
      },
    }
  }

  /**
   * The invariant gate (ARCH-MIGRATION-1 / B19): an invariant migration starts only when the
   * affected requirements have a MEASURED green case. No record or no green evidence is a named
   * refusal, never a silent assumption.
   */
  const invariant = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const ids = (Array.isArray(input.requirementIds) ? input.requirementIds : []).map(String).filter((id) => id !== '')
    const loaded = load(cwd, initiative)
    if (!loaded.ok || !loaded.exists) return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs an Analysis Record with measured green cases; none was found' }
    const record = loaded.record
    const green = []
    for (const row of record.trace) {
      if (ids.length > 0 && !ids.includes(row.requirementId)) continue
      for (const task of row.tasks) {
        for (const evidence of Array.isArray(task.evidence) ? task.evidence : []) {
          if (plainObject(evidence) && evidence.exitCode === 0 && asString(evidence.caseId) !== '') green.push({ requirementId: row.requirementId, caseId: evidence.caseId, runId: evidence.runId })
        }
      }
    }
    if (green.length === 0) return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs a measured green case for the affected requirements before it starts; the library has none (run the case first)' }
    return { ok: true, green: green.length, requirements: [...new Set(green.map((entry) => entry.requirementId))] }
  }

  return { read, list, upsert, check, impact, change, invariant, linkTask, gate, debt, taskCloseRefusal, goalRefusal, deleteRequirement, recordEvidence, migrateDeferrals, criteriaOf, draftRequirement, confirmRequirement, archiveStale, activeRequirements, claritySignal, createInitiative, archiveRequirement, decideRequirement, removeInitiative, dir: storeDir }
}

export const service = { createService, fingerprints: { fingerprintOf, requirementSpecHash } }
