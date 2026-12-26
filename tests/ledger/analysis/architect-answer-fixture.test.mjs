/*
PROOF: the full architect answer in the intake block format parses with zero unrecognized entries
Behavior: parseDocument reads Requirement, Case, Decision, Item and Plan item blocks with their
  fields (capability/acceptance for a requirement; requirement/expected/steps/runCommand for a case;
  decision/rationale/alternatives/requirementIds for a decision; description/order/verification/
  completionCondition/stopReasons/batchId/links for an item); every entity keeps its id and
  zero entries are reported as unrecognized.
Fails when: a block heading or field is dropped, an entity loses a field, or the parser reports
  an unrecognized region for the documented answer format.
Production path: scripts/lib/plan/intake.mjs (parseDocument, one grammar owner);
  scripts/ledger/analysis/lib/analysis-document-intake.mjs consumes the same parse result.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDocument } from '../../../scripts/lib/plan/intake.mjs'

const ANSWER = `# Architect answer — harness-workflow

**Initiative:** harness-workflow

### Requirement: The owner confirms an answer at intake
id: R-ANSWER
kind: FR
capability: The owner previews the architect's answer and commits it into the record
acceptance: AC-1: the requirement lands with draft false and source.by owner; AC-2: the full answer parses with zero unrecognized entries
text: The owner's commit is the confirmation; the record stays ready

### Case: The full answer parses
id: case-architect-answer
requirement: The architect answer is read as requirements, cases, decisions and plan items
expected: parseDocument returns zero unrecognized entries
steps: paste the answer; preview it; commit it
reason: proves the one grammar owner reads the full format
testPath: tests/ledger/analysis/architect-answer-fixture.test.mjs
runCommand: node --test tests/ledger/analysis/architect-answer-fixture.test.mjs
automated: true
reqId: R-ANSWER
authorRole: BACKEND
source: owner

### Decision: ARCH-INTAKE-1 — one grammar owner
id: ARCH-INTAKE-1
decision: The parser in scripts/lib/plan/intake.mjs is the one owner of the answer grammar
rationale: One format read by the owner path and the tools
alternatives: a second parser in the panel - rejected because the two formats drift
requirementIds: R-ANSWER

### Item: Wire the owner intake
id: PLAN-I1
description: Land a document requirement as confirmed
order: 1
batchId: B-1
verification: case
completionCondition: the fixture parses with zero unrecognized entries
stopReasons: a block is unrecognized; a field is unknown
role: BACKEND
wave: W1
changeClass: L1
requirements: R-ANSWER
caseIds: case-architect-answer
links: req:R-ANSWER; case:case-architect-answer

### Plan item: Confirm the answer at intake
id: PLAN-I2
verification: proof
completionCondition: the committed requirement is not a draft
stopReasons: the owner rejects the item
batchId: B-2
order: 2
requirements: R-ANSWER
`

test('the full architect answer parses into all five block kinds with zero unrecognized', () => {
  const parsed = parseDocument(ANSWER)
  assert.deepEqual(parsed.unrecognized, [], 'the documented answer format has no unrecognized region')
  const requirement = parsed.requirements.find((row) => row.id === 'R-ANSWER')
  assert.equal(requirement?.capability, 'The owner previews the architect\'s answer and commits it into the record')
  assert.equal(requirement?.acceptance.length, 2)
  assert.equal(requirement?.kind, 'FR')
  const testCase = parsed.cases.find((row) => row.id === 'case-architect-answer')
  assert.equal(testCase?.expected, 'parseDocument returns zero unrecognized entries')
  assert.deepEqual(testCase?.steps, ['paste the answer', 'preview it', 'commit it'])
  assert.equal(testCase?.runCommand, 'node --test tests/ledger/analysis/architect-answer-fixture.test.mjs')
  assert.equal(testCase?.automated, true)
  assert.equal(testCase?.reqId, 'R-ANSWER')
  const decision = parsed.decisions.find((row) => row.id === 'ARCH-INTAKE-1')
  assert.equal(decision?.rationale, 'One format read by the owner path and the tools')
  assert.deepEqual(decision?.requirementIds, ['R-ANSWER'])
  const item = parsed.items.find((row) => row.id === 'PLAN-I1')
  assert.equal(item?.order, 1)
  assert.equal(item?.verification, 'case')
  assert.equal(item?.completionCondition, 'the fixture parses with zero unrecognized entries')
  assert.deepEqual(item?.stopReasons, ['a block is unrecognized', 'a field is unknown'])
  assert.equal(item?.batchId, 'B-1')
  assert.equal(item?.links.some((link) => link.kind === 'req' && link.id === 'R-ANSWER'), true)
  assert.equal(item?.links.some((link) => link.kind === 'case' && link.id === 'case-architect-answer'), true)
  const planItem = parsed.items.find((row) => row.id === 'PLAN-I2')
  assert.equal(planItem?.verification, 'proof')
  assert.equal(planItem?.batchId, 'B-2')
  assert.deepEqual(planItem?.requirementIds, ['R-ANSWER'])
})
