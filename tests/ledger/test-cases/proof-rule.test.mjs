/*
PROOF: the proof rule separates behavioural red from infrastructure failure and evidence from proof
Behavior: redFailureKind names behaviour, import, preparation and timeout; criterionGaps names a
  criterion with no measured observation; continuousUiEvidence needs checked intermediate content;
  returnToPlanned moves a requirement to planned with before-status history and no wrong flag;
  evidenceScope marks an artificial fixture as mechanism, not product evidence.
Fails when: an import/preparation failure counts as a behavioural red, a listed criterion without
  an observation passes, a screenshot-only check passes as continuous UI proof, insufficient proof
  marks the implementation wrong, or artificial data is reported as product evidence.
Production path: scripts/ledger/test-cases/lib/proof-rule.mjs, exported by test-cases.mjs and used by
  case_run to refuse a non-behavioural red (test-cases-tools-run.mjs).
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { redFailureKind, criterionGaps, continuousUiEvidence, returnToPlanned, evidenceScope, auditRuleCopies, postAcceptanceDefect } from '../../../scripts/ledger/test-cases/lib/proof-rule.mjs'

test('a red run fails on behaviour, not on import, preparation or timeout', () => {
  assert.equal(redFailureKind({ exitCode: 1, stderr: 'AssertionError [ERR_ASSERTION]: expected A, got B' }), 'behaviour')
  assert.equal(redFailureKind({ exitCode: 1, stderr: "Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'x'" }), 'import')
  assert.equal(redFailureKind({ exitCode: 1, stderr: 'preparation failed: lock timeout' }), 'preparation')
  assert.equal(redFailureKind({ exitCode: 1, timedOut: true, stderr: '' }), 'timeout')
})

test('every criterion needs its measured observation and UI proof needs intermediate content', () => {
  const record = { coveredCriterionIds: ['AC-1', 'AC-2'], criterionObservations: { 'AC-1': 'live run: shown count 50 of 50' } }
  assert.deepEqual(criterionGaps(record, ['AC-1', 'AC-2']), ['AC-2'])
  assert.equal(continuousUiEvidence({ metrics: { intermediate: 3, contentChecked: true }, finalOnly: false }), true)
  assert.equal(continuousUiEvidence({ metrics: { screenshots: 2 }, finalOnly: true }), false)
})

test('insufficient proof returns planned with history and mechanism checks stay separate', () => {
  const returned = returnToPlanned({ requirements: [{ id: 'R-1', status: 'proven' }], history: [] }, { requirementId: 'R-1', reason: 'the red run failed on import, not behaviour' })
  assert.equal(returned.ok, true)
  assert.equal(returned.requirement.status, 'planned')
  assert.equal(returned.requirement.wrong, undefined)
  assert.equal(returned.historyEntry.reason, 'the red run failed on import, not behaviour')
  assert.equal(returned.historyEntry.before.status, 'proven')
  assert.equal(evidenceScope({ fixture: true, realism: 'artificial data for a mechanism check' }), 'mechanism')
  assert.equal(evidenceScope({ fixture: false, realism: 'live :3080 user path' }), 'product')
})

test('the duplicate-rule audit reads files and a post-acceptance defect keeps its cause and case', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-rule-h28-'))
  try {
    mkdirSync(join(dir, 'owner'))
    mkdirSync(join(dir, 'reuse'))
    mkdirSync(join(dir, 'copy'))
    const ruleLine = "export const CRITICAL_FIELDS = ['question', 'links', 'returnConditions']"
    writeFileSync(join(dir, 'owner', 'rule.mjs'), ruleLine + '\n')
    writeFileSync(join(dir, 'reuse', 'use.mjs'), "import { CRITICAL_FIELDS } from '../owner/rule.mjs'\nexport const fields = CRITICAL_FIELDS\n")
    writeFileSync(join(dir, 'copy', 'dup.mjs'), '// independent copy of the rule\n' + ruleLine + '\n')
    const audit = auditRuleCopies({ root: dir, owner: { path: 'owner/rule.mjs' }, candidates: [{ id: 'reuse', path: 'reuse/use.mjs' }, { id: 'copy', path: 'copy/dup.mjs' }] })
    assert.deepEqual(audit.accepted, ['reuse'])
    assert.deepEqual(audit.rejected, [{ id: 'copy', path: 'copy/dup.mjs', line: 2 }])
    assert.deepEqual(audit.nextChangeFiles, ['owner/rule.mjs'])
    const defect = postAcceptanceDefect({ defect: 'the second copy drifted', cause: 'review trusted the implementer self-report', caseId: 'case-h28-1' })
    assert.equal(defect.ok, true)
    assert.equal(defect.cause, 'review trusted the implementer self-report')
    assert.equal(defect.reproductionCase, 'case-h28-1')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
