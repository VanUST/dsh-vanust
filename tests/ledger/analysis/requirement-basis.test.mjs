/*
PROOF: a requirement without a basis is flagged by the check BEFORE a run, not only when its proof is refused
Behavior: checkRecord (reached by analysis_check and by the readiness of every analysis_upsert and
  analysis_read) reports requirement_basis_missing as a WARNING for a requirement whose source names
  no usable basis: no kind, or a kind whose reference is incomplete (document without path/sha256/
  section, message without sessionId/messageId, proposal without the owner's approval message).
  A complete document basis, a complete message basis and a complete proposal with approval carry
  no warning. The record stays ready: the deep verification (hash, section, resolvable message)
  remains authorityOf's job at the proof, so the warning does not weaken it.
Fails when: a requirement can be written and read with no basis and nothing says so until the
  independent run is refused (authority_missing at the proof), or the warning fires on a complete
  basis and turns the record unready.
Production path: scripts/ledger/analysis/store.mjs (basisShapeOf, checkRecord), read through
  scripts/ledger/analysis/store.mjs (analysis_upsert / analysis_check).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'основание требования', why: 'проверка до прогона', status: 'в работе', fromYou: 'ничего' }
const SERVICE = () => createService({}, { warn() {}, info() {} })

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'requirement-basis-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}

/** A record complete enough to be ready: the warning is the only thing under test. */
const readyRecord = (source) => ({
  title: 'Basis check',
  requestedSolution: 'Flag a requirement without a basis before the run.',
  businessOutcome: { problem: 'The proof is refused only after the run.', outcome: 'The gap is visible when the record is written.', successMetrics: ['the warning is in the check'] },
  process: { current: [{ id: 'P-0', name: 'record a requirement with no basis', actors: ['root'] }], target: [{ id: 'P-1', name: 'record the basis beside the requirement', actors: ['root'] }] },
  requirements: [{
    id: 'FR1',
    kind: 'FR',
    text: 'The owner can see that a requirement has no basis before a run.',
    acceptance: ['the check names the missing basis'],
    capability: 'The owner sees a requirement without a basis before the proof is attempted.',
    status: 'unverified',
    ...(source === undefined ? {} : { source }),
  }],
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'check the record', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] }] },
  data: [{ id: 'D-1', name: 'docs/analysis/<initiative>.json', owner: 'BACKEND', description: 'one record per initiative' }],
  contracts: [],
  invariants: [{ id: 'I-1', text: 'A warning never blocks the record.' }],
  decisions: [{ id: 'DEC-1', decision: 'The rule lives in checkRecord.', rationale: 'One owner of the rule.', alternatives: ['a write-time refusal - rejected because legacy records would stop reading'] }],
  openQuestions: [],
  trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
  sizing: { class: 'L1', reasons: ['one record field'] },
})

const write = (cwd, source, initiative = 'basis-check') => SERVICE().upsert(cwd, {
  initiative,
  human: HUMAN,
  patch: { status: 'ready', ...readyRecord(source) },
})

const basisFindings = (report) => (Array.isArray(report?.findings) ? report.findings : [])
  .filter((finding) => finding.code === 'requirement_basis_missing')

test('a requirement with no basis is flagged by the check and by the write response', () => {
  const cwd = workspace()
  const made = write(cwd, undefined)
  assert.equal(made.ok, true, JSON.stringify(made))
  const fromWrite = basisFindings(made.check)
  assert.equal(fromWrite.length, 1, JSON.stringify(made.check?.findings))
  assert.equal(fromWrite[0].severity, 'warning')
  assert.equal(fromWrite[0].path, 'requirements[0].source')
  assert.match(fromWrite[0].message, /FR1/)
  const read = SERVICE().read(cwd, { initiative: 'basis-check' })
  assert.equal(read.ok, true, JSON.stringify(read))
  assert.equal(read.readiness.ok, true, 'the warning must not make the record unready')
  assert.equal(basisFindings(read.check).length, 1, JSON.stringify(read.check?.findings))
})

test('the legacy quote without a kind is flagged; a complete document basis is not', () => {
  const legacy = workspace()
  write(legacy, { by: 'owner', quote: 'The owner said so.' })
  const legacyRead = SERVICE().read(legacy, { initiative: 'basis-check' })
  assert.equal(basisFindings(legacyRead.check).length, 1, JSON.stringify(legacyRead.check?.findings))

  const documented = workspace()
  const made = write(documented, {
    by: 'owner',
    kind: 'document',
    quote: 'The owner pointed at section 4.',
    document: { path: 'HARNESS-REVIEW.md', sha256: 'a'.repeat(64), section: '## 4. What to remove' },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  assert.equal(basisFindings(made.check).length, 0, JSON.stringify(made.check?.findings))

  const approved = workspace()
  const proposal = write(approved, {
    by: 'agent',
    kind: 'proposal',
    approval: { specHash: 'b'.repeat(64), message: { sessionId: 'session-owner', messageId: 'message-owner-1' } },
  }, 'basis-check-proposal')
  assert.equal(proposal.ok, true, JSON.stringify(proposal))
  assert.equal(basisFindings(proposal.check).length, 0, JSON.stringify(proposal.check?.findings))
})

test('an incomplete basis of a named kind is flagged with the shape it is missing', () => {
  const cwd = workspace()
  const made = write(cwd, { by: 'owner', kind: 'document', document: { path: 'HARNESS-REVIEW.md' } })
  assert.equal(made.ok, true, JSON.stringify(made))
  const findings = basisFindings(made.check)
  assert.equal(findings.length, 1, JSON.stringify(made.check?.findings))
  assert.match(findings[0].message, /authority_document_missing/)
})
