/*
PURPOSE
  H03 AC-1 acceptance: the author, requirement agreement, architecture choice, result
  confirmation and product acceptance are different acts; a new document without an owner source
  is visible but not acceptable; an agent cannot write consent; runs and the architect verdict are
  not the owner's acceptance. Covers R-H04, R-H24 and R-H06 AC-1.
INPUTS
  a disposable Analysis Record (owner-sourced and unsourced-draft requirements, proof runs and an
  architect verdict) written through the public createService().upsert.
OUTPUTS
  exit 0 with an ok line when the rights hold, exit 1 at the first failed expectation.
KEYWORDS  H03, rights, consent, owner basis, agent, runs, architect verdict, AC-1
*/
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixture, HUMAN, acceptance, readRecord, BUILD_A } from './fixture.mjs'

const { cwd, initiative, service, record } = await makeFixture()
const file = join(cwd, 'docs', 'analysis', `${initiative}.json`)
const before = readRecord(cwd, initiative)
const pa = acceptance('PA-1', 'R-OWN', BUILD_A)
const humanField = HUMAN

// 1. Proof runs and an architect verdict are not an owner acceptance.
assert.ok(record.trace.some((row) => (row.tasks ?? []).some((task) => task.taskId === 'TASK-001')), 'the fixture carries a run task linked in trace')
assert.equal(record.architectVerdict?.verdict, 'approved', 'the fixture carries an approved architect verdict')
assert.equal((record.productAcceptances ?? []).length, 0, 'a completed run and the architect verdict did not create an owner acceptance')

// 2. An agent cannot write the owner acceptance.
const agent = await service.upsert(cwd, { initiative, expectedRev: before.rev, patch: { productAcceptances: [pa] }, by: 'agent' })
assert.equal(agent?.ok, false, 'an agent write of productAcceptances must be refused')
assert.deepEqual(readRecord(cwd, initiative), before, 'the refused agent write changed the record')

// 3. The owner can accept a requirement that has an owner source; the record keeps the version,
// hash, scope, runs, verdict, limitations and the way back.
const human = await service.upsert(cwd, { initiative, expectedRev: before.rev, patch: { productAcceptances: [pa] }, by: 'human', human: humanField, operationId: 'op-1' })
assert.notEqual(human?.ok, false, `the human owner write was refused: ${JSON.stringify(human)}`)
const accepted = readRecord(cwd, initiative)
const stored = (accepted.productAcceptances ?? []).find((entry) => entry.id === 'PA-1')
assert.ok(stored, 'the owner acceptance is stored as its own record')
for (const field of ['decision', 'at', 'by', 'version', 'buildHash', 'scope', 'runs', 'verdict', 'limitations', 'returnTo']) {
  assert.ok(stored[field] !== undefined, `the owner acceptance carries ${field}`)
}
assert.equal(stored.buildHash, BUILD_A, 'the accepted measured build hash is stored')
assert.equal(stored.scope[0].requirementId, 'R-OWN', 'the accepted scope names the requirement')

// 4. A new document without an owner source is visible but not acceptable.
const unsourced = await service.upsert(cwd, { initiative, expectedRev: accepted.rev, patch: { productAcceptances: [...(accepted.productAcceptances ?? []), acceptance('PA-2', 'R-NEW', BUILD_A)] }, by: 'human', human: humanField, operationId: 'op-2' })
assert.equal(unsourced?.ok, false, 'an acceptance that names a requirement without an owner basis must be refused')
assert.equal((readRecord(cwd, initiative).productAcceptances ?? []).some((entry) => entry.id === 'PA-2'), false, 'the refused acceptance was not stored')
assert.ok(readRecord(cwd, initiative).requirements.some((r) => r.id === 'R-NEW'), 'the unsourced document stays visible for reading')

// 5. The author of an agent proposal is not the owner: the proposal alone cannot be accepted
// and the stored acceptance keeps by=owner.
assert.equal(stored.by, 'owner', 'the acceptance is recorded in the owner name, not the author name')
const authorWrite = await service.upsert(cwd, { initiative, expectedRev: readRecord(cwd, initiative).rev, patch: { approvals: [{ id: 'AP-1', requirementId: 'R-NEW', by: 'agent', decision: 'approved' }] }, by: 'agent' })
assert.equal(authorWrite?.ok, false, 'an agent author cannot write an owner approval/consent')


// 6. R-H24 AC-1: an architecture/change proposal awaiting the owner's choice is stored as
// proposed, not as an approved or implemented decision; dependent work has not started.
const afterAuth = readRecord(cwd, initiative)
const proposed = await service.upsert(cwd, { initiative, expectedRev: afterAuth.rev, patch: { approvals: [{ id: 'AP-P', kind: 'architecture', requirementId: 'R-NEW', decision: 'proposed', at: '2026-12-16T00:12:00.000Z', by: 'agent' }] }, by: 'human', human: humanField, operationId: 'op-p' })
assert.notEqual(proposed?.ok, false, `the owner could record a proposal awaiting a decision: ${JSON.stringify(proposed)}`)
const ap = (readRecord(cwd, initiative).approvals ?? []).find((entry) => entry.id === 'AP-P')
assert.ok(ap, 'the proposal is visible in the record')
assert.equal(ap.decision, 'proposed', 'a proposal awaiting the owner is not stored as approved')
assert.equal(readRecord(cwd, initiative).trace.find((row) => row.requirementId === 'R-NEW')?.status, 'planned', 'dependent work has not started before the owner chooses')

// 7. R-H24 AC-2: agreed and implemented are distinguishable: owner acceptance of a version does
// not change the requirement from not-implemented to proven.
const statusAfter = readRecord(cwd, initiative).requirements.find((r) => r.id === 'R-OWN')?.status
assert.equal(statusAfter, 'unverified', 'owner acceptance does not claim the requirement is implemented/proven')

// 8. Without the state/ directory there is no measurement: acceptance is refused.
const stateDir = join(cwd, 'state')
renameSync(stateDir, join(cwd, '.state-away'))
const noState = await service.upsert(cwd, { initiative, expectedRev: readRecord(cwd, initiative).rev, patch: { productAcceptances: [...(readRecord(cwd, initiative).productAcceptances ?? []), acceptance('PA-NOSTATE', 'R-OWN2', BUILD_A)] }, by: 'human', human: humanField, operationId: 'op-nostate' })
renameSync(join(cwd, '.state-away'), stateDir)
assert.equal(noState?.ok, false, 'an acceptance without the state directory (no measurement) is refused')
assert.equal(noState.code, 'build_measurement_unknown', 'the missing measurement directory is named')
assert.equal((readRecord(cwd, initiative).productAcceptances ?? []).some((entry) => entry.id === 'PA-NOSTATE'), false, 'the unmeasured acceptance was not stored')

console.log(JSON.stringify({ ok: true, check: 'h03-rights', copied: cwd, acceptance: stored.id, buildHash: stored.buildHash, agentRefused: agent?.code ?? true, unsourcedRefused: unsourced?.code ?? true, authorRefused: authorWrite?.code ?? true, proposal: ap.decision, noMeasurement: noState.code }))

if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1'] }))
