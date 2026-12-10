/**
 * The basis a brief prints beside a requirement.
 *
 * WHY IT IS READ FROM THE ANALYSIS SERVICE. The REQ register does not carry the basis: the
 * analysis mirror writes title, criteria, status, criteriaHash and body, and REQ.source is the
 * author's seat. The owner's message, the versioned document section and the approved proposal
 * live in the Analysis Record, which the `analysis` service serves. The brief reads that record
 * and renders the source it finds; it does not re-implement the proof rule (hash, section bytes,
 * message history - those stay authorityOf's job at the proof).
 *
 * The three kinds and the fields are the ones the analysis record stores
 * (AUTHORITY_KINDS / AUTHORITY_*_KEYS in plugins/analysis/store.mjs). The packages are installed
 * separately, so the shape is repeated here and stays a reader of the record, not a second owner.
 */

export const BASIS_KINDS = ['message', 'document', 'proposal']

/** The nested object, or null. */
function objectAt(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

const text = (value) => (typeof value === 'string' ? value.trim() : '')

/**
 * Resolve the basis of one REQ from its analysis record.
 *
 * @param analysis - the `analysis` service (createService) or undefined.
 * @param cwd - the workspace.
 * @param req - the REQ frontmatter, which carries analysisRef {initiative, requirementId}.
 * @returns {kind: 'document'|'message'|'proposal', ...} |
 *          {kind: 'none', message} (the record is readable and names no basis) |
 *          {kind: 'unknown', message} (the record could not be read, so the basis is not checked)
 */
export function basisOf(analysis, cwd, req) {
  const ref = objectAt(req?.analysisRef)
  const initiative = text(ref?.initiative)
  const requirementId = text(ref?.requirementId)
  // A register written before the mirror, or a REQ created by hand: no record names it.
  if (initiative === '' || requirementId === '') {
    return { kind: 'none', message: 'no analysis record names this requirement' }
  }
  if (analysis === undefined || analysis === null || typeof analysis.read !== 'function') {
    return { kind: 'unknown', message: 'the analysis service is not mounted, so the basis is not checked' }
  }
  let read
  try {
    read = analysis.read(cwd, { initiative })
  } catch (error) {
    return { kind: 'unknown', message: 'the analysis record could not be read: ' + (error instanceof Error ? error.message : String(error)) }
  }
  if (read === null || typeof read !== 'object' || read.ok !== true) {
    return { kind: 'unknown', message: 'the analysis record "' + initiative + '" could not be read (' + text(read?.code) + ')' }
  }
  if (read.exists === false) {
    return { kind: 'none', message: 'the analysis record "' + initiative + '" was not found' }
  }
  const requirements = Array.isArray(read.record?.requirements) ? read.record.requirements : []
  const requirement = requirements.find((row) => row !== null && typeof row === 'object' && text(row.id) === requirementId)
  if (requirement === undefined) {
    return { kind: 'none', message: 'the analysis record "' + initiative + '" does not name requirement ' + requirementId }
  }
  const source = objectAt(requirement.source)
  if (source === null) return { kind: 'none', message: 'the analysis record names no source for ' + requirementId }
  const kind = text(source.kind)
  if (!BASIS_KINDS.includes(kind)) {
    // The legacy pair {by, quote} is a quotation, not one of the three kinds; it cannot be acted on.
    return { kind: 'none', message: 'the source names no usable kind (message, document or proposal); a quotation without one is not an approval' }
  }
  const quote = text(source.quote)
  if (kind === 'document') {
    const document = objectAt(source.document)
    const path = text(document?.path)
    const sha256 = text(document?.sha256)
    const section = text(document?.section)
    const missing = [
      path === '' ? 'path' : '',
      sha256 === '' ? 'sha256' : '',
      section === '' ? 'section' : '',
    ].filter((part) => part !== '')
    return { kind, quote, path, sha256, section, missing }
  }
  if (kind === 'message') {
    const message = objectAt(source.message)
    const sessionId = text(message?.sessionId)
    const messageId = text(message?.messageId)
    const missing = [sessionId === '' ? 'sessionId' : '', messageId === '' ? 'messageId' : ''].filter((part) => part !== '')
    return { kind, quote, sessionId, messageId, missing }
  }
  const approval = objectAt(source.approval)
  const message = objectAt(approval?.message)
  const sessionId = text(message?.sessionId)
  const messageId = text(message?.messageId)
  return { kind, quote, approved: approval !== null && sessionId !== '' && messageId !== '', sessionId, messageId }
}
