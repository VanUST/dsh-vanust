/*
PROOF: a document basis is written through the public write path, and a wrong version is refused by the basis rule
Behavior: createService().upsert - the function analysis_upsert calls - accepts
  source {kind:'document', message, document:{path, sha256, section}} on a requirement, writes it and
  reads it back with the same fields; authorityOf approves that basis against the document's bytes.
  A wrong sha256 reads as authority_document_version and a section the file does not contain reads
  as authority_document_section - a refusal of the BASIS, not of the record shape (invalid_record).
  The legacy source {by, quote} still writes and reads unchanged, and an unknown key inside source
  is still refused as unknown_key: the list widened, the check did not disappear.
Fails when: the write schema and normalizeSource disagree about the source keys (the defect: the
  schema knew only by/quote, so a document basis was 10 unknown_key findings), a basis is written
  but not verified, or the legacy pair stops reading.
Production path: plugins/analysis/store.mjs (validateStrict, normalizeSource, authorityOf), reached
  through plugins/analysis/analysis.mjs (analysis_upsert -> service.upsert).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { authorityOf, createService } from '../store.mjs'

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

function write(cwd, source) {
  return SERVICE().upsert(cwd, {
    initiative: 'authority',
    human: HUMAN,
    patch: { title: 'Authority', requirements: [requirement(source)] },
  })
}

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

test('an unknown key inside source is still refused', () => {
  const cwd = workspace()
  const made = write(cwd, { ...documentBasis(), extra: 'not a basis field' })
  assert.equal(made.ok, false, JSON.stringify(made))
  assert.equal(made.code, 'invalid_record')
  const finding = (made.findings ?? []).find((entry) => entry.code === 'unknown_key' && entry.path.includes('.source.'))
  assert.ok(finding !== undefined, JSON.stringify(made.findings))
  assert.match(finding.path, /requirements\[0\]\.source\.extra/)
})
