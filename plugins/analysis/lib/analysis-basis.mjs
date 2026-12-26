import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { arrayAt, asString, criteriaOf, invalid, objectAt, plainObject, uniqueIds } from '../store.mjs'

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
export const AUTHORITY_OWNER_FOREIGN_KEYS = ['specHash', 'message', 'document', 'approval']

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
    if (document.path.startsWith('pasted:')) {
      const rest = document.path.slice('pasted:'.length)
      const [embedded, sectionHash] = rest.split('#')
      const normalized = embedded.startsWith('sha256:') ? embedded.slice('sha256:'.length) : embedded
      if (normalized !== document.sha256) return { kind, approved: false, code: 'authority_document_version' }
      if (document.section === '') return { kind, approved: false, code: 'authority_document_section' }
      if (sectionHash !== undefined && createHash('sha256').update(document.section, 'utf8').digest('hex') !== sectionHash) {
        return { kind, approved: false, code: 'authority_document_section' }
      }
      return { kind, approved: true, document }
    }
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
export function bindAuthority(requirement) {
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
export function mintOwnerBasis(source, path, now) {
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
export function ownerProposalOf(source) {
  const quote = asString(source.quote)
  return { kind: 'proposal', by: 'agent', ...(quote === '' ? {} : { quote }) }
}

export function normalizeCriteria(value, path) {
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
export function normalizeBasisObject(value, path, keys) {
  if (value === undefined || value === null) return undefined
  const raw = objectAt(value, path)
  const row = {}
  for (const key of keys) {
    const text = asString(raw[key])
    if (text !== '') row[key] = text
  }
  return Object.keys(row).length === 0 ? undefined : row
}

const CONSENT_ACCEPTANCE_FIELDS = ['id', 'decision', 'at', 'by', 'version', 'buildHash', 'scope', 'runs', 'verdict', 'limitations', 'returnTo']
/** The effective version of a requirement: old rows without the field read as 1. */
export const requirementVersionOf = (requirement) => Number.isSafeInteger(requirement?.version) && requirement.version >= 1 ? requirement.version : 1
/** The content hash of one decision; an approval names this hash to bind the owner's choice to the text. */
export const decisionHashOf = (decision) => 'sha256:' + createHash('sha256').update(JSON.stringify(stableConsentJson(decision ?? {}))).digest('hex')
/** The measured build identity: canonical JSON of the running profile and plugins, when the drift is in sync. */
function buildHashProblem(cwd, buildHash) {
  let index
  try {
    index = JSON.parse(readFileSync(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  } catch {
    return consentRefusal('build_measurement_unknown', 'the running build is not measured (no readable state/views/index.json drift); an owner acceptance cannot name an unmeasured build. Nothing was written.')
  }
  const drift = plainObject(index?.drift) ? index.drift : null
  if (drift === null) return consentRefusal('build_measurement_unknown', 'the running build is not measured (no drift in state/views/index.json); an owner acceptance cannot name an unmeasured build. Nothing was written.')
  if (asString(drift.status) !== 'in-sync') {
    return consentRefusal('build_not_in_sync', 'the running build is not measured in sync (' + (asString(drift.status) || 'unknown') + '); an owner acceptance names only an in-sync build. Nothing was written.')
  }
  const running = plainObject(drift.running) ? drift.running : null
  if (running === null || asString(running.profileHash) === '' || !plainObject(running.plugins)) {
    return consentRefusal('build_measurement_unknown', 'the running build has no measured profileHash and plugins; an owner acceptance cannot name it. Nothing was written.')
  }
  const canonical = JSON.stringify(stableConsentJson({ profileHash: running.profileHash, plugins: running.plugins }))
  const expected = 'sha256:' + createHash('sha256').update(canonical).digest('hex')
  if (buildHash !== expected) {
    return consentRefusal('build_hash_mismatch', 'owner acceptance names build "' + buildHash + '", the running measured build is "' + expected + '". Nothing was written.')
  }
  return null
}
const CONSENT_APPROVAL_DECISIONS = ['proposed', 'approved', 'rejected']
const stableConsentJson = (value) => {
  if (Array.isArray(value)) return value.map(stableConsentJson)
  if (value !== null && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) if (value[key] !== undefined) out[key] = stableConsentJson(value[key])
    return out
  }
  return value
}
const consentRefusal = (code, message) => ({ ok: false, code, message })
const hasOwnConsent = (value, key) => plainObject(value) && Object.prototype.hasOwnProperty.call(value, key)
const operationHashOf = (patch) => createHash('sha256').update(JSON.stringify(stableConsentJson(patch ?? {}))).digest('hex')
const scopeOf = (entry) => Array.isArray(entry?.scope) ? entry.scope.map((row) => plainObject(row) ? asString(row.requirementId) + '@' + String(row.version ?? '') : '') : []
const scopesOverlap = (left, right) => {
  const ids = new Set(left.map((value) => value.split('@')[0]))
  return right.some((value) => ids.has(value.split('@')[0]))
}
/** An owner outcome is its own record: version, build, scope, evidence, limits and the way back. */
function acceptanceProblem(entry) {
  if (!plainObject(entry)) return consentRefusal('invalid_acceptance', 'a product acceptance must be an object')
  for (const field of CONSENT_ACCEPTANCE_FIELDS) {
    if (entry[field] === undefined) return consentRefusal('invalid_acceptance', 'product acceptance carries ' + field)
  }
  if (asString(entry.id) === '') return consentRefusal('invalid_acceptance', 'a product acceptance needs an id')
  if (asString(entry.decision) !== 'accepted') return consentRefusal('invalid_acceptance', 'decision must be accepted')
  if (asString(entry.by) !== 'owner') return consentRefusal('invalid_acceptance', 'an owner outcome is recorded in the owner name')
  if (asString(entry.at) === '' || Number.isNaN(Date.parse(asString(entry.at)))) return consentRefusal('invalid_acceptance', 'at must be an ISO time')
  if (asString(entry.version) === '' || asString(entry.buildHash) === '' || asString(entry.returnTo) === '') return consentRefusal('invalid_acceptance', 'version, buildHash and returnTo must be named')
  if (!Array.isArray(entry.limitations) || !entry.limitations.every((value) => typeof value === 'string')) return consentRefusal('invalid_acceptance', 'limitations must be a list of strings')
  if (!Array.isArray(entry.runs)) return consentRefusal('invalid_acceptance', 'runs must be a list')
  if (!plainObject(entry.verdict)) return consentRefusal('invalid_acceptance', 'verdict must be an object')
  if (!Array.isArray(entry.scope) || entry.scope.length === 0) return consentRefusal('invalid_acceptance', 'scope must name at least one requirement version')
  for (const row of entry.scope) {
    if (!plainObject(row) || asString(row.requirementId) === '' || !Number.isSafeInteger(row.version) || row.version < 1) {
      return consentRefusal('invalid_acceptance', 'each scope row names requirementId and a positive version')
    }
  }
  if (entry.decisionVersions !== undefined) {
    if (!Array.isArray(entry.decisionVersions)) return consentRefusal('invalid_acceptance', 'decisionVersions must be a list')
    for (const row of entry.decisionVersions) {
      if (!plainObject(row) || asString(row.decisionId) === '' || asString(row.hash) === '') return consentRefusal('invalid_acceptance', 'each decisionVersions row names decisionId and hash')
    }
  }
  if (entry.planRevisions !== undefined) {
    if (!Array.isArray(entry.planRevisions)) return consentRefusal('invalid_acceptance', 'planRevisions must be a list')
    for (const row of entry.planRevisions) {
      if (!plainObject(row) || asString(row.planId) === '' || !Number.isSafeInteger(row.revision) || row.revision < 0) return consentRefusal('invalid_acceptance', 'each planRevisions row names planId and revision')
    }
  }
  return null
}
const ownerBasisOf = (requirement) => plainObject(requirement) && requirement.draft !== true
  && plainObject(requirement.source) && asString(requirement.source.kind) === 'owner' && asString(requirement.source.quote) !== ''

/** A repeat with a completed operationId returns the stored record without writing. */
export function consentReplay(current, input) {
  const id = asString(input?.operationId).trim()
  if (id === '') return undefined
  const operations = Array.isArray(current?.consentOperations) ? current.consentOperations : []
  const known = operations.find((entry) => asString(entry?.id) === id)
  if (known === undefined) return undefined
  if (known.hash !== operationHashOf(input?.patch ?? {})) {
    return consentRefusal('operation_id_conflict', 'operationId "' + id + '" already completed a different write; nothing was written')
  }
  return { ok: true, created: false, replay: true, rev: current.rev, record: current }
}

/** The operation to remember after a successful write; a document intake names its document hash. */
export function consentOperationOf(input, patch, at, rev) {
  const id = asString(input?.operationId).trim()
  if (id === '') return undefined
  const override = asString(input?.operationHash)
  return { id, hash: override === '' ? operationHashOf(patch) : override, at, rev }
}

/**
 * The owner's approvals and product acceptances merge by id, never disappear by absence, and
 * never move an existing outcome to another build or scope. Agents cannot write either.
 */
export function consentInput(current, patch, input, { exists = false, cwd = '' } = {}) {
  const touchesAcceptances = hasOwnConsent(patch, 'productAcceptances')
  const touchesApprovals = hasOwnConsent(patch, 'approvals')
  if (!touchesAcceptances && !touchesApprovals) return { ok: true }
  if (asString(input?.by) !== 'human') {
    return consentRefusal('owner_only_field', 'productAcceptances and approvals are written by the owner only; an agent cannot record consent. Nothing was written.')
  }
  const out = {}
  if (touchesAcceptances) {
    if (!Array.isArray(patch.productAcceptances)) return consentRefusal('invalid_acceptance', 'productAcceptances must be a list')
    const rows = (Array.isArray(current?.productAcceptances) ? current.productAcceptances : []).slice()
    const byId = new Map(rows.map((row, at) => [asString(row?.id), at]))
    for (const incoming of patch.productAcceptances) {
      const id = plainObject(incoming) ? asString(incoming.id).trim() : ''
      if (id === '') return consentRefusal('invalid_acceptance', 'a product acceptance needs an id')
      const at = byId.get(id)
      if (at !== undefined) {
        if (JSON.stringify(stableConsentJson(rows[at])) !== JSON.stringify(stableConsentJson(incoming))) {
          return consentRefusal('product_acceptance_immutable', 'owner outcome "' + id + '" is immutable; another build or scope is a new acceptance, the old one stays in history')
        }
        continue
      }
      const problem = acceptanceProblem(incoming)
      if (problem !== null) return problem
      const buildProblem = cwd === '' ? null : buildHashProblem(cwd, asString(incoming.buildHash))
      if (buildProblem !== null) return buildProblem
      const scope = scopeOf(incoming)
      const latest = rows.slice().reverse().find((row) => scopesOverlap(scopeOf(row), scope))
      if (latest !== undefined && asString(latest.buildHash) === asString(incoming.buildHash)
        && JSON.stringify(stableConsentJson(latest.scope)) === JSON.stringify(stableConsentJson(incoming.scope))) {
        return consentRefusal('stale_consent', 'the owner outcome for this build and scope already exists; a stale view does not write consent')
      }
      rows.push(incoming)
      byId.set(id, rows.length - 1)
    }
    out.productAcceptances = rows
  }
  if (touchesApprovals) {
    if (!Array.isArray(patch.approvals)) return consentRefusal('invalid_approval', 'approvals must be a list')
    const rows = (Array.isArray(current?.approvals) ? current.approvals : []).slice()
    const byId = new Map(rows.map((row, at) => [asString(row?.id), at]))
    for (const incoming of patch.approvals) {
      const id = plainObject(incoming) ? asString(incoming.id).trim() : ''
      if (id === '') return consentRefusal('invalid_approval', 'an approval needs an id')
      const at = byId.get(id)
      if (at === undefined) {
        if (asString(incoming.decision) !== '' && !CONSENT_APPROVAL_DECISIONS.includes(asString(incoming.decision))) {
          return consentRefusal('invalid_approval', 'approval decision must be one of ' + CONSENT_APPROVAL_DECISIONS.join(', '))
        }
        rows.push(incoming)
        byId.set(id, rows.length - 1)
        continue
      }
      const old = rows[at]
      if (asString(old?.decision) === 'rejected' && asString(incoming.decision) !== 'rejected') {
        return consentRefusal('approval_rejected_locked', 'approval "' + id + '" is rejected and cannot come back as approved; nothing was written')
      }
      if (JSON.stringify(stableConsentJson(old)) !== JSON.stringify(stableConsentJson(incoming))) rows[at] = incoming
    }
    out.approvals = rows
  }
  return { ok: true, patch: out, exists }
}

/** The stored owner outcomes name requirements with an owner basis in this same record. */
export function consentValidate(record, { cwd = '', previous = [] } = {}) {
  const requirements = new Map((Array.isArray(record?.requirements) ? record.requirements : []).map((row) => [asString(row?.id), row]))
  const acceptances = Array.isArray(record?.productAcceptances) ? record.productAcceptances : []
  const previousIds = new Set((Array.isArray(previous) ? previous : []).map((row) => asString(row?.id)))
  const seen = new Set()
  for (const entry of acceptances) {
    const problem = acceptanceProblem(entry)
    if (problem !== null) return problem
    const id = asString(entry.id).trim()
    if (seen.has(id)) return consentRefusal('invalid_acceptance', 'duplicate product acceptance id "' + id + '"')
    seen.add(id)
    // A stored outcome is history: a later requirement/decision/plan change does not invalidate
    // the old record, only a new acceptance is compared with the versions it names.
    if (previousIds.has(id)) continue
    const scopeIds = new Set()
    for (const row of entry.scope) {
      const requirement = requirements.get(asString(row.requirementId))
      if (requirement === undefined) return consentRefusal('acceptance_scope_unknown', 'product acceptance "' + id + '" names unknown requirement ' + asString(row.requirementId))
      if (!ownerBasisOf(requirement)) {
        return consentRefusal('acceptance_requires_owner_basis', 'requirement ' + asString(row.requirementId) + ' has no owner basis; it stays readable but cannot be accepted')
      }
      const currentVersion = requirementVersionOf(requirement)
      if (currentVersion !== row.version) {
        return consentRefusal('acceptance_scope_version_mismatch', 'requirement ' + asString(row.requirementId) + ' is at version ' + currentVersion + ', the owner acceptance names version ' + row.version + '; read the new version and accept it separately')
      }
      scopeIds.add(asString(row.requirementId))
    }
    const decisions = (Array.isArray(record?.decisions) ? record.decisions : [])
      .filter((decision) => (Array.isArray(decision?.requirementIds) ? decision.requirementIds : []).some((requirementId) => scopeIds.has(asString(requirementId))))
    const givenVersions = Array.isArray(entry.decisionVersions) ? entry.decisionVersions : []
    for (const decision of decisions) {
      const hash = decisionHashOf(decision)
      const recordVersion = (Array.isArray(record?.decisionVersions) ? record.decisionVersions : []).find((row) => asString(row?.decisionId) === asString(decision.id))
      const given = givenVersions.find((row) => asString(row?.decisionId) === asString(decision.id))
      if (given === undefined || asString(given.hash) !== hash || (recordVersion !== undefined && asString(recordVersion.hash) !== hash)) {
        return consentRefusal('acceptance_decision_version_mismatch', 'decision ' + asString(decision.id) + ' changed or its version was not named; the owner acceptance names decisionVersions matching the current decision')
      }
    }
    if (cwd !== '' && existsSync(join(cwd, 'state', 'plan'))) {
      const actual = new Map()
      try {
        for (const name of readdirSync(join(cwd, 'state', 'plan'))) {
          if (!name.endsWith('.md')) continue
          const text = readFileSync(join(cwd, 'state', 'plan', name), 'utf8')
          const id = /^id:\s*(PLAN-\d+)\s*$/m.exec(text)?.[1]
          const revision = Number(/^revision:\s*(\d+)\s*$/m.exec(text)?.[1])
          if (id !== undefined) actual.set(id, revision)
        }
      } catch {
        return consentRefusal('acceptance_plan_revision_unknown', 'the state plan revisions could not be read; the owner acceptance cannot be compared with them. Nothing was written.')
      }
      const given = Array.isArray(entry.planRevisions) ? entry.planRevisions : []
      for (const row of given) {
        if (!actual.has(asString(row.planId))) return consentRefusal('acceptance_plan_revision_mismatch', 'plan item ' + asString(row.planId) + ' is not in the state ledger; the owner acceptance cannot name its revision')
        if (actual.get(asString(row.planId)) !== row.revision) {
          return consentRefusal('acceptance_plan_revision_mismatch', 'plan item ' + asString(row.planId) + ' is at revision ' + actual.get(asString(row.planId)) + ', the owner acceptance names revision ' + row.revision)
        }
      }
      for (const planId of actual.keys()) {
        if (!given.some((row) => asString(row?.planId) === planId)) {
          return consentRefusal('acceptance_plan_revision_mismatch', 'plan item ' + planId + ' is not named by the owner acceptance; read its current revision before accepting')
        }
      }
    } else if (entry.planRevisions !== undefined) {
      const actual = Array.isArray(record?.planRevisions) ? record.planRevisions : []
      for (const row of entry.planRevisions) {
        const stored = actual.find((candidate) => asString(candidate?.planId) === asString(row.planId))
        if (stored === undefined || stored.revision !== row.revision) return consentRefusal('acceptance_plan_revision_mismatch', 'plan item ' + asString(row.planId) + ' has no matching stored revision; the owner acceptance cannot name it')
      }
    }
  }
  for (const entry of Array.isArray(record?.approvals) ? record.approvals : []) {
    if (!plainObject(entry) || asString(entry.id) === '') return consentRefusal('invalid_approval', 'an approval needs an id')
    if (asString(entry.decision) !== '' && !CONSENT_APPROVAL_DECISIONS.includes(asString(entry.decision))) {
      return consentRefusal('invalid_approval', 'approval decision must be one of ' + CONSENT_APPROVAL_DECISIONS.join(', '))
    }
  }
  return null
}
