/**
 * PURPOSE
 *   The Analysis Record store: one repo-tracked JSON document per initiative under *   `docs/analysis/<initiative>.json`, with compare-and-set writes, an atomic temp-file + *   rename, a semantic fingerprint, a completeness checker and an impact calculator. It is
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
 * ACCEPTS: R-INTAKE R-PLANEXEC
 * PROOF: node --test plugins/analysis/test/document-intake.test.mjs
 */
import { SEMANTIC_FIELDS, OBJECT_PATCHES, PATCHABLE, AGENT_REQUIREMENT_KEYS, AGENT_DECISION_KEYS, ARCHITECT_PLAN_FIELDS, ownerFieldIn, agentReReadyRefusal, OWNER_REQUIREMENT_FIELDS, ownerAuthorshipMoved, AnalysisError, invalid, canonical, traceMappingOf, semanticSlice, fingerprintOf, LEGACY_FINGERPRINT_VERSIONS, legacySemanticView, fingerprintStatusOf } from './lib/analysis-mask.mjs'
import { AUTHORITY_KINDS, AUTHORITY_SOURCE_KEYS, AUTHORITY_MESSAGE_KEYS, AUTHORITY_DOCUMENT_KEYS, AUTHORITY_APPROVAL_KEYS, AUTHORITY_OWNER_KEYS, AUTHORITY_OWNER_FOREIGN_KEYS, quoteHashOf, requirementBasisHash, authorityOf, basisShapeOf, bindAuthority, mintOwnerBasis, ownerProposalOf, normalizeCriteria, normalizeBasisObject } from './lib/analysis-basis.mjs'
import { validateStrict } from './lib/analysis-validate.mjs'
import { createServiceBase } from './lib/analysis-service-base.mjs'
import { createServiceWrite } from './lib/analysis-service-write.mjs'
import { createServiceActions } from './lib/analysis-service-actions.mjs'
import { createServiceReads } from './lib/analysis-service-reads.mjs'
import { createServiceEvidence } from './lib/analysis-service-evidence.mjs'
import { createServiceGates } from './lib/analysis-service-gates.mjs'
import { createServiceChange } from './lib/analysis-service-change.mjs'
import { createDocumentIntake } from './lib/analysis-document-intake.mjs'

import { asString, criteriaOf, requirementSpecHash } from './lib/analysis-normalize.mjs'
export const SCHEMA_VERSION = 1
export const RECORD_STATUSES = ['draft', 'ready', 'completed']
// THE ONE CLASS SET. `plugins/taskboard/taskboard.mjs` reads this export instead of keeping a
// copy: a class that exists on one side only is a row the board accepts and the gate refuses,
// or the reverse. `ops` is a manifest version bump (a repack, a restore): it changes no
// contract, architecture or data, so it needs no Analysis Record (E1 / B-27).
export const CHANGE_CLASSES = Object.freeze(['L0', 'ops', 'L1', 'L2'])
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
export const OPEN_REQUIREMENT_STATUSES = new Set(['unverified', 'planned'])
/** Statuses that end a requirement's obligation; they are not work and not debt. */
export const CLOSED_REQUIREMENT_STATUSES = new Set(['deferred', 'withdrawn', 'superseded', 'rejected'])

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
export const ACTIVE_CASE_STATUSES = new Set(['active', 'verified'])
export const EVIDENCE_KEYS = ['build', 'caseId', 'coveredCriterionIds', 'exitCode', 'finishedAt', 'runId']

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
  forecast: 2000,
  falsification: 2000,
  observation: 2000,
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


export function createService(config = {}, logger = undefined) {
  const dirName = asString(config.dir) || 'docs/analysis'
  const historyLimit = Number.isSafeInteger(config.historyLimit) && config.historyLimit > 0 ? config.historyLimit : 50
  const scope = {}
  const revisions = new Map()
  const part0 = createServiceBase({ dirName, config, revisions }, scope)
  const part1 = createServiceWrite({ historyLimit, config }, scope)
  const part2 = createServiceActions({ historyLimit }, scope)
  const part3 = createServiceReads({ historyLimit }, scope)
  const part4 = createServiceEvidence({ historyLimit, config }, scope)
  const part5 = createServiceGates({ config }, scope)
  const part6 = createServiceChange({ historyLimit }, scope)
  const part7 = createDocumentIntake({}, scope)
  Object.assign(scope, part0, part1, part2, part3, part4, part5, part6, part7)
  const { activeRequirements, admitCloseRuns, documentIntake, applyProofRuns, archiveRequirement, archiveStale, attachEvidence, carriesEvidence, caseRecordOf, change, check, claritySignal, confirmRequirement, createInitiative, debt, decideRequirement, deleteRequirement, describe, draftRequirement, fileHashOf, gate, goalRefusal, impact, independentSemanticFindings, invariant, latestRevision, linkTask, list, load, loadAll, migrateDeferrals, read, recordEvidence, recordPath, removeInitiative, removedRequirements, resolveAuthorityMessage, staleOf, storeDir, taskCloseRefusal, timestamp, treeBuildOf, upsert, write } = scope
  return { read, list, upsert, check, impact, change, invariant, linkTask, gate, debt, taskCloseRefusal, goalRefusal, deleteRequirement, recordEvidence, migrateDeferrals, criteriaOf, draftRequirement, confirmRequirement, archiveStale, activeRequirements, claritySignal, createInitiative, archiveRequirement, decideRequirement, removeInitiative, removedRequirements, documentIntake, 'document-intake': documentIntake, latestRevision, dir: storeDir }
}


export const service = { createService, fingerprints: { fingerprintOf, requirementSpecHash } }

export { SEMANTIC_FIELDS, OBJECT_PATCHES, PATCHABLE, AGENT_REQUIREMENT_KEYS, AGENT_DECISION_KEYS, ARCHITECT_PLAN_FIELDS, ownerFieldIn, agentReReadyRefusal, OWNER_REQUIREMENT_FIELDS, ownerAuthorshipMoved, AnalysisError, invalid, canonical, traceMappingOf, semanticSlice, fingerprintOf, LEGACY_FINGERPRINT_VERSIONS, legacySemanticView, fingerprintStatusOf, AUTHORITY_KINDS, AUTHORITY_SOURCE_KEYS, AUTHORITY_MESSAGE_KEYS, AUTHORITY_DOCUMENT_KEYS, AUTHORITY_APPROVAL_KEYS, AUTHORITY_OWNER_KEYS, AUTHORITY_OWNER_FOREIGN_KEYS, quoteHashOf, requirementBasisHash, authorityOf, basisShapeOf, bindAuthority, mintOwnerBasis, ownerProposalOf, normalizeCriteria, normalizeBasisObject, validateStrict }

export { humanFieldProblem } from './lib/analysis-core.mjs'
export { surfaceHashOf } from './lib/analysis-record.mjs'
export { ambiguousOwnershipOf, arrayAt, asString, asStringArray, criteriaOf, normalizeSource, objectAt, plainObject, requirementCriteriaHash, requirementSpecHash, uniqueIds } from './lib/analysis-normalize.mjs'
export { TOP_LEVEL_KEYS, checkRecord, completionOf, emptyRecord, normalizeRecord } from './lib/analysis-check.mjs'
export { affectedOf, architectureHash, capabilityActionOf, decidedByOf, mergePatch, mergePatchByIds, normalizedInitiative, ownerQuoteOf, requirementChanges, requirementDecisionRefusal, requirementMap, requirementWriteRefusal, tierOf } from './lib/analysis-merge.mjs'
