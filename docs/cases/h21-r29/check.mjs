/*
PURPOSE   R-H29 independent acceptance of the proof rule: a red run must fail on concrete product
          behaviour, not import/launch/preparation; every acceptance criterion needs a measured
          observation; visible UI behaviour needs a continuous scenario with intermediate content;
          insufficient proof returns a requirement to planned with history, not as a wrong
          implementation; a mechanism check on artificial data is marked separately.
INPUTS    plugins/test-cases/lib/proof-rule.mjs (public contract expected from BACKEND) and the
          analysis fixture helpers; no production state, no :3080.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-5; exit 1 naming the missing rule.
CONTRACT EXPECTED FROM BACKEND
  redFailureKind(run) -> 'behaviour' | 'import' | 'launch' | 'preparation' | 'timeout'
  criterionGaps(record, criteria) -> criterion ids that have no measured observation
  continuousUiEvidence(run) -> true only when intermediate states were checked, not screenshots only
  returnToPlanned(record, {requirementId, reason}) -> {ok, requirement, historyEntry}
  evidenceScope(record) -> 'mechanism' | 'product'
*/
import assert from 'node:assert/strict'

let module = null
try { module = await import('../../../plugins/test-cases/lib/proof-rule.mjs') } catch {}

let failed = null
let step = 'start'
try {
  step = 'ac1-red-behaviour-not-import-or-preparation'
  assert.ok(module !== null && typeof module.redFailureKind === 'function', 'the test-cases library exposes the proof rule (redFailureKind)')
  assert.equal(module.redFailureKind({ exitCode: 1, stderr: 'AssertionError [ERR_ASSERTION]: expected A, got B' }), 'behaviour', 'a failed assertion is a behavioural red')
  assert.equal(module.redFailureKind({ exitCode: 1, stderr: "Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'x'" }), 'import', 'an import failure is not a behavioural red')
  assert.equal(module.redFailureKind({ exitCode: 1, stderr: 'preparation failed: lock timeout' }), 'preparation', 'a preparation failure is not a behavioural red')
  assert.equal(module.redFailureKind({ exitCode: 1, timedOut: true, stderr: '' }), 'timeout', 'a launch timeout is not a behavioural red')

  step = 'ac2-every-criterion-has-measured-observation'
  assert.equal(typeof module.criterionGaps, 'function', 'the library can report criteria without measured observations')
  const record = { coveredCriterionIds: ['AC-1', 'AC-2'], criterionObservations: { 'AC-1': 'live run: shown count 50 of 50' } }
  assert.deepEqual(module.criterionGaps(record, ['AC-1', 'AC-2']), ['AC-2'], 'a criterion without an observation is named, not accepted from the list alone')

  step = 'ac3-continuous-ui-with-intermediate-content'
  assert.equal(typeof module.continuousUiEvidence, 'function', 'the library checks continuous UI evidence')
  assert.equal(module.continuousUiEvidence({ metrics: { intermediate: 3, contentChecked: true }, finalOnly: false }), true, 'a continuous scenario with checked intermediate content passes')
  assert.equal(module.continuousUiEvidence({ metrics: { screenshots: 2 }, finalOnly: true }), false, 'a screenshot/final-state-only check does not pass as a continuous UI proof')

  step = 'ac4-insufficient-proof-returns-planned-with-history'
  assert.equal(typeof module.returnToPlanned, 'function', 'insufficient proof can return a requirement to planned')
  const returned = module.returnToPlanned({ requirements: [{ id: 'R-1', status: 'proven' }], history: [] }, { requirementId: 'R-1', reason: 'the red run failed on import, not behaviour' })
  assert.equal(returned.ok, true, 'returning to planned succeeds')
  assert.equal(returned.requirement.status, 'planned', 'the requirement returns to planned, not violated')
  assert.equal(returned.requirement.wrong, undefined, 'the implementation is not declared wrong because evidence is insufficient')
  assert.equal(returned.historyEntry.reason, 'the red run failed on import, not behaviour', 'the return reason is kept in history')
  assert.equal(returned.historyEntry.before.status, 'proven', 'history keeps the previous status')

  step = 'ac5-mechanism-check-marked-separately'
  assert.equal(typeof module.evidenceScope, 'function', 'mechanism checks are separated from product evidence')
  assert.equal(module.evidenceScope({ fixture: true, realism: 'artificial data for a mechanism check' }), 'mechanism', 'an artificial fixture is tagged as a mechanism check, not product proof')
  assert.equal(module.evidenceScope({ fixture: false, realism: 'live :3080 user path' }), 'product', 'a live product observation is tagged as product evidence')

  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: proof rule checks are enabled')
  console.log(JSON.stringify({ ok: true, check: 'h21-r29', rules: 5 }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, rules: 5 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h21-r29', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
}
if (failed !== null) process.exit(1)
