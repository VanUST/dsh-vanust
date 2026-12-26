/*
PROOF: acceptance case R-ANSWER (P5a) - a document/owner requirement lands confirmed at intake, the full architect answer parses
Behavior: drives the analysis document intake (createService + documentIntake preview/commit) and the
  one grammar owner parseDocument from scripts/lib/plan/intake.mjs. Asserts from the requirement: a
  requirement committed through the intake path lands draft:false with source.by 'owner' and the
  record stays ready; an agent-origin commit is still refused (human_origin_required) and writes
  nothing; the full architect answer (Requirement/Case/Decision/Item/Plan item blocks) parses with
  zero unrecognized entries and every entity keeps its fields.
Fails when: a committed requirement stays a draft or loses the owner basis, the record leaves ready
  on an owner commit, an agent commit is accepted, or the parse reports unrecognized entries or
  drops a block kind/field.
Production path: scripts/lib/plan/intake.mjs and scripts/ledger/analysis/store.mjs
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile } from 'node:fs/promises'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../scripts/ledger/analysis/store.mjs'
import { parseDocument } from '../../scripts/lib/plan/intake.mjs'
const HUMAN = { what: 'answer intake acceptance', why: 'the owner pastes an answer', status: 'checked', fromYou: 'paste the answer' }
const INIT = 'answer-intake-test'
const doc = (rid, capability) => `# Plan
**Initiative:** ${INIT}

### Requirement: ${capability}
id: ${rid}
kind: FR
capability: ${capability}
acceptance: AC-1: the requirement lands confirmed at intake
text: ${capability}
`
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
const metrics = {}

// scenario 1: owner/document requirement lands confirmed; the record stays ready
{
  const cwd = await mkdtemp(join(tmpdir(), 'accept-answer-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  const made = await service.upsert(cwd, { initiative: INIT, expectedRev: 0, human: HUMAN, by: 'human', patch: {
    title: 'Answer intake', requestedSolution: 'paste and commit', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'p', actors: ['owner'], steps: ['paste'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'r', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    requirements: [{ id: 'R-OLD', kind: 'FR', text: 'Old capability', capability: 'Old capability', acceptance: ['AC-1: old check'], status: 'unverified', source: { kind: 'owner', by: 'owner', quote: 'Old capability' } }],
    trace: [{ requirementId: 'R-OLD', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
  } })
  assert.equal(made.ok, true, JSON.stringify(made).slice(0, 300))
  const preview = await service.documentIntake(cwd, { action: 'preview', text: doc('R-ANSWER-1', 'The owner confirms an answer at intake') })
  assert.equal(preview.ok, true, JSON.stringify(preview).slice(0, 300))
  const committed = await service.documentIntake(cwd, { action: 'commit', text: doc('R-ANSWER-1', 'The owner confirms an answer at intake'), expectedRev: preview.rev, documentHash: preview.documentHash, by: 'human' })
  assert.equal(committed.ok, true, JSON.stringify(committed).slice(0, 300))
  const recordPath = join(cwd, 'docs', 'analysis', INIT + '.json')
  const record = JSON.parse(await readFile(recordPath, 'utf8'))
  const landed = record.requirements.find((row) => row.id === 'R-ANSWER-1')
  assert.equal(landed?.draft, false, 'the committed requirement must not stay a draft')
  assert.equal(landed?.source?.by, 'owner', 'the committed requirement carries the owner basis')
  assert.equal(record.status, 'ready', 'the owner commit keeps the record ready')
  metrics.owner_commit_ok = 1
  // scenario 2: an agent-origin commit is still refused and writes nothing
  const before = await readFile(recordPath, 'utf8')
  const refused = await service.documentIntake(cwd, { action: 'commit', text: doc('R-AGENT-X', 'An agent must not commit'), expectedRev: record.rev, by: 'agent' })
  assert.equal(refused.code, 'human_origin_required', JSON.stringify(refused).slice(0, 200))
  assert.equal(await readFile(recordPath, 'utf8'), before, 'the agent-origin commit wrote the record')
  metrics.agent_refused_ok = 1
}

// scenario 3: the full architect answer parses with zero unrecognized entries
{
  const parsed = parseDocument(ANSWER)
  assert.deepEqual(parsed.unrecognized, [], 'the documented answer format has unrecognized entries')
  const requirement = parsed.requirements.find((row) => row.id === 'R-ANSWER')
  assert.equal(requirement?.capability, "The owner previews the architect's answer and commits it into the record")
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
  metrics.answer_parse_ok = 1
}

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-ANSWER: owner requirement lands confirmed at intake and the full architect answer parses', () => {
  for (const name of ['owner_commit_ok', 'agent_refused_ok', 'answer_parse_ok']) assert.equal(metrics[name], 1, name + ' did not hold')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
