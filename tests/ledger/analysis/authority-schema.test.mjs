/*
PROOF: a document basis is written through the public write path, and a wrong version is refused by the basis rule
Behavior: createService().upsert - the function analysis_upsert calls - accepts
  source {kind:'document', message, document:{path, sha256, section}} on a requirement, writes it and
  reads it back with the same fields; authorityOf approves that basis against the document's bytes.
  A wrong sha256 reads as authority_document_version and a section the file does not contain reads
  as authority_document_section - a refusal of the BASIS, not of the record shape (invalid_record).
  The legacy source {by, quote} still writes and reads unchanged, and an unknown key inside source
  is still refused as unknown_key: the list widened, the check did not disappear.
  The owner kind {kind:'owner', by:'owner', quote, quoteHash, capturedAt} is minted only by a
  human-origin submission (by:'human', the door the panel uses): the write computes quoteHash over
  the stored quote bytes and authorityOf recomputes it on read, so a quote changed by one byte
  reads as authority_quote_changed. The same payload submitted without that origin is stored as a
  proposal plus a draft. A submitted quoteHash that describes different bytes is refused with
  authority_quote_hash_mismatch and the record bytes stay identical; an owner basis that names a
  document is refused, because nothing outside the quote may be part of it; a proposal written
  before this kind still reads, with the warning that its basis is not an approval.
Fails when: the write schema and normalizeSource disagree about the source keys (the defect: the
  schema knew only by/quote, so a document basis was 10 unknown_key findings), a basis is written
  but not verified, an agent submission mints an owner basis, a tampered quote is written, or the
  legacy pair stops reading.
Production path: scripts/ledger/analysis/store.mjs (validateStrict, normalizeSource, authorityOf), reached
  through scripts/ledger/analysis/store.mjs (analysis_upsert -> service.upsert).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { authorityOf, createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'основание требования', why: 'публичная запись', status: 'в работе', fromYou: 'ничего' }
const SERVICE = () => createService({}, { warn() {}, info() {} })
const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const DOC_TEXT = '# Review\n\n## 3. Briefs\n\nThe owner pointed at this section.\n\n## 4. What to remove\n\nThe owner wants less process.\n'

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'authority-schema-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  writeFileSync(join(cwd, 'HARNESS-REVIEW.md'), DOC_TEXT)
  return cwd
}

const requirement = (source) => ({
  id: 'FR1',
  kind: 'FR',
  text: 'The owner can record the basis of a requirement.',
  acceptance: ['the basis is stored and read back'],
  capability: 'The owner can record which document and section a requirement comes from.',
  status: 'unverified',
  source,
})

function write(cwd, source, by) {
  return SERVICE().upsert(cwd, {
    initiative: 'authority',
    human: HUMAN,
    ...(by === undefined ? {} : { by }),
    patch: { title: 'Authority', requirements: [requirement(source)] },
  })
}

const OWNER_QUOTE = 'Владелец сказал: основание — его собственные слова, метка A.'
const OWNER_TAMPERED = 'Владелец сказал: основание — его собственные слова, метка Б.'
const CAPTURED = '2026-12-10T00:00:00.000Z'
const ownerBasis = (overrides = {}) => ({
  kind: 'owner',
  by: 'owner',
  quote: OWNER_QUOTE,
  quoteHash: sha256(OWNER_QUOTE),
  capturedAt: CAPTURED,
  ...overrides,
})
const basisFindings = (report) => (Array.isArray(report?.findings) ? report.findings : [])
  .filter((finding) => finding.code === 'requirement_basis_missing')

const documentBasis = (overrides = {}) => ({
  by: 'owner',
  kind: 'document',
  quote: 'The owner pointed at section 4.',
  message: { sessionId: 'session-owner', messageId: 'message-owner-1' },
  document: { path: 'HARNESS-REVIEW.md', sha256: sha256(DOC_TEXT), section: '## 4. What to remove' },
  ...overrides,
})

test('a document basis is written through the public path and reads back', () => {
  const cwd = workspace()
  const made = write(cwd, documentBasis())
  assert.equal(made.ok, true, JSON.stringify({ code: made.code, findings: made.findings }))
  assert.equal(made.findings?.some((finding) => finding.code === 'unknown_key'), undefined)
  const read = SERVICE().read(cwd, { initiative: 'authority' })
  assert.equal(read.ok, true, JSON.stringify(read))
  const row = read.record.requirements[0]
  assert.equal(row.source.kind, 'document')
  assert.equal(row.source.document.path, 'HARNESS-REVIEW.md')
  assert.equal(row.source.document.sha256, sha256(DOC_TEXT))
  assert.equal(row.source.document.section, '## 4. What to remove')
  assert.equal(row.source.message.messageId, 'message-owner-1')
  assert.equal(typeof row.source.specHash, 'string', 'the basis is bound to the text and criteria it approves')
  const verdict = authorityOf(row, { cwd })
  assert.equal(verdict.approved, true, JSON.stringify(verdict))
  assert.equal(verdict.kind, 'document')
})

test('a wrong version and a missing section are basis refusals, not a schema refusal', () => {
  const cwd = workspace()
  const wrongVersion = write(cwd, documentBasis({ document: { path: 'HARNESS-REVIEW.md', sha256: 'a'.repeat(64), section: '## 4. What to remove' } }))
  assert.equal(wrongVersion.ok, true, JSON.stringify({ code: wrongVersion.code, findings: wrongVersion.findings }))
  const versionRow = SERVICE().read(cwd, { initiative: 'authority' }).record.requirements[0]
  assert.equal(authorityOf(versionRow, { cwd }).code, 'authority_document_version')

  const other = workspace()
  const wrongSection = write(other, documentBasis({ document: { path: 'HARNESS-REVIEW.md', sha256: sha256(DOC_TEXT), section: '## 9. Missing' } }))
  assert.equal(wrongSection.ok, true, JSON.stringify({ code: wrongSection.code, findings: wrongSection.findings }))
  const sectionRow = SERVICE().read(other, { initiative: 'authority' }).record.requirements[0]
  assert.equal(authorityOf(sectionRow, { cwd: other }).code, 'authority_document_section')
})

test('the legacy pair still writes and reads as before', () => {
  const cwd = workspace()
  const made = write(cwd, { by: 'owner', quote: 'цитата владельца' })
  assert.equal(made.ok, true, JSON.stringify({ code: made.code, findings: made.findings }))
  const row = SERVICE().read(cwd, { initiative: 'authority' }).record.requirements[0]
  assert.deepEqual(row.source, { by: 'owner', quote: 'цитата владельца' })
  assert.equal(authorityOf(row, { cwd }).approved, false, 'an old quote is not an approval')
  assert.equal(authorityOf(row, { cwd }).code, 'authority_unknown')
})

test('a human submission mints an owner basis, and the read recomputes its quote hash', () => {
  const cwd = workspace()
  const made = write(cwd, ownerBasis(), 'human')
  assert.equal(made.ok, true, JSON.stringify({ code: made.code, findings: made.findings }))
  const row = SERVICE().read(cwd, { initiative: 'authority' }).record.requirements[0]
  assert.equal(row.source.kind, 'owner')
  assert.equal(row.source.by, 'owner')
  assert.equal(row.source.quote, OWNER_QUOTE)
  assert.equal(row.source.quoteHash, sha256(OWNER_QUOTE), 'the stored hash is sha256 of the stored quote bytes')
  assert.equal(row.source.capturedAt, CAPTURED)
  assert.deepEqual(Object.keys(row.source).sort(), ['by', 'capturedAt', 'kind', 'quote', 'quoteHash'])
  assert.equal(authorityOf(row, { cwd }).approved, true, JSON.stringify(authorityOf(row, { cwd })))
  const altered = { ...row, source: { ...row.source, quote: OWNER_TAMPERED } }
  const verdict = authorityOf(altered, { cwd })
  assert.equal(verdict.approved, false, 'a quote changed by one byte still reads as an approval: the stored hash was trusted, not recomputed')
  assert.equal(verdict.code, 'authority_quote_changed')
})

test('the same payload without the human origin is a proposal plus a draft', () => {
  const cwd = workspace()
  const made = write(cwd, ownerBasis())
  assert.equal(made.ok, true, JSON.stringify({ code: made.code, findings: made.findings }))
  const row = SERVICE().read(cwd, { initiative: 'authority' }).record.requirements[0]
  assert.equal(row.source.kind, 'proposal')
  assert.equal(row.source.by, 'agent', 'the agent does not write in the owner name')
  assert.equal(row.source.quoteHash, undefined, 'an agent did not capture the quote')
  assert.equal(row.source.capturedAt, undefined)
  assert.equal(row.draft, true)
  assert.equal(authorityOf(row, { cwd }).approved, false)
})

test('a quoteHash that does not describe the quote is refused and the record is untouched', () => {
  const cwd = workspace()
  const created = write(cwd, ownerBasis(), 'human')
  assert.equal(created.ok, true, JSON.stringify(created))
  const path = join(cwd, 'docs', 'analysis', 'authority.json')
  const before = readFileSync(path)
  const rev = SERVICE().read(cwd, { initiative: 'authority' }).record.rev
  const refused = SERVICE().upsert(cwd, {
    initiative: 'authority',
    expectedRev: rev,
    by: 'human',
    patch: { requirements: [{ id: 'FR1', source: ownerBasis({ quote: OWNER_TAMPERED }) }] },
  })
  assert.equal(refused.ok, false, 'a quote whose quoteHash describes different bytes was written')
  assert.equal(refused.code, 'authority_quote_hash_mismatch')
  assert.deepEqual(readFileSync(path), before, 'the refused write changed the record bytes')
  assert.equal(SERVICE().read(cwd, { initiative: 'authority' }).record.rev, rev, 'the refused write moved the revision')
})

test('an owner basis carries the quote and nothing else', () => {
  const cwd = workspace()
  const made = write(cwd, ownerBasis({ document: { path: 'HARNESS-REVIEW.md', sha256: sha256(DOC_TEXT), section: '## 4. What to remove' } }), 'human')
  assert.equal(made.ok, false, 'a document reference was written inside an owner basis')
  assert.equal(made.code, 'authority_source_foreign')
  assert.match(made.message, /document/)
  assert.equal(existsSync(join(cwd, 'docs', 'analysis', 'authority.json')), false, 'a refused write left a record behind')
})

test('a proposal written before the owner kind still reads, with the warning', () => {
  const cwd = workspace()
  const made = write(cwd, { kind: 'proposal', by: 'agent', quote: OWNER_QUOTE })
  assert.equal(made.ok, true, JSON.stringify({ code: made.code, findings: made.findings }))
  const read = SERVICE().read(cwd, { initiative: 'authority' })
  assert.equal(read.ok, true, JSON.stringify(read))
  assert.equal(read.record.requirements[0].source.kind, 'proposal')
  assert.equal(basisFindings(read.check).length, 1, JSON.stringify(read.check?.findings))
  assert.equal(authorityOf(read.record.requirements[0], { cwd }).code, 'authority_approval_required')
})

test('an unknown key inside source is still refused', () => {
  const cwd = workspace()
  const made = write(cwd, { ...documentBasis(), extra: 'not a basis field' })
  assert.equal(made.ok, false, JSON.stringify(made))
  assert.equal(made.code, 'invalid_record')
  const finding = (made.findings ?? []).find((entry) => entry.code === 'unknown_key' && entry.path.includes('.source.'))
  assert.ok(finding !== undefined, JSON.stringify(made.findings))
  assert.match(finding.path, /requirements\[0\]\.source\.extra/)
})
