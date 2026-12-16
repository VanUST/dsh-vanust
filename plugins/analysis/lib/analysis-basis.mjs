import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
