/*
PROOF: a plan premise names its location and the orchestrator refuses a missing one before work
Behavior: premiseReviewOf records location, owner, code, defects, conflict and cost; a premise
  naming a location that does not exist is refused with premise_refuted and returnTo ARCHITECT;
  an unrelated defect is kept in unrelatedDefects and is never changed here.
Fails when: a premise is accepted without its six facts, a non-existent location passes, or an
  unrelated defect is dropped or altered.
Production path: plugins/orchestrator/lib/orch-brief.mjs (premiseReviewOf), called from
  plugins/orchestrator/lib/orch-delegate-phase-a.mjs before any task is created.
*/
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { premiseReviewOf } from '../lib/orch-brief.mjs'

const cwd = process.cwd()
const premise = (over = {}) => ({
  claim: 'the rule exists in the current code',
  location: 'plugins/orchestrator/orchestrator.mjs:1',
  owner: 'orchestrator',
  code: 'delegate_task',
  defects: [],
  conflict: 'no boundary conflict',
  cost: 'one local change',
  ...over,
})

test('a premise is recorded by six facts and a missing location returns to the architect', () => {
  const allowed = premiseReviewOf([premise()], cwd)
  assert.equal(allowed.ok, true, JSON.stringify(allowed))
  for (const key of ['location', 'owner', 'code', 'defects', 'conflict', 'cost']) {
    assert.notEqual(String(allowed.premiseReview[key] ?? ''), '', 'missing premise fact ' + key)
  }
  const refused = premiseReviewOf([premise({ location: 'plugins/orchestrator/does-not-exist.mjs:10' })], cwd)
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'premise_refuted')
  assert.equal(refused.returnTo, 'ARCHITECT')
})

test('an unrelated defect is recorded separately and left alone', () => {
  const result = premiseReviewOf([premise({ defects: ['unrelated data loss in another module'] })], cwd)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.premiseReview.unrelatedDefects, ['unrelated data loss in another module'])
  assert.equal(result.premiseReview.defects, 'unrelated data loss in another module')
})
