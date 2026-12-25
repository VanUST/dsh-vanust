/*
PURPOSE
  H03 AC-2 acceptance: a stale view writes no consent and shows the divergence while the previous
  record stays; a safe repeat after a mid-write failure writes no false consent and no duplicates;
  proof runs and an approved architect verdict do not create an owner acceptance; a changed build
  or agreed scope cannot transfer an owner acceptance and the old record stays in history; the
  owner outcome is its own immutable record with version, scope, runs/verdict, limitations and
  the way back. Covers R-H05, R-H06 AC-1/AC-2, R-H24.
INPUTS
  a disposable Analysis Record and the public createService().upsert.
OUTPUTS
  exit 0 with an ok line when the version rules hold, exit 1 at the first failed expectation.
KEYWORDS  H03, version, stale view, retry, operationId, build hash, owner outcome, AC-2
*/
import assert from 'node:assert/strict'
import { chmodSync } from 'node:fs'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { makeFixture, HUMAN, acceptance, readRecord, BUILD_A, BUILD_B, RUNNING_B, writeMeasurement } from './fixture.mjs'

const { cwd, initiative, service, record } = await makeFixture()
const current = () => readRecord(cwd, initiative)
const owner = (patch, expectedRev, operationId) => service.upsert(cwd, { initiative, expectedRev, patch, by: 'human', human: HUMAN, operationId })

// 0. R-H06 AC-1: proof runs and an architect verdict are not an owner acceptance.
assert.ok(record.trace.some((row) => (row.tasks ?? []).some((task) => task.taskId === 'TASK-001')), 'the fixture carries a run task linked in trace')
assert.equal(record.architectVerdict?.verdict, 'approved', 'the fixture carries an approved architect verdict')
assert.equal((record.productAcceptances ?? []).length, 0, 'a completed run and the architect verdict did not create an owner acceptance')

// 1. The owner outcome is a separate record with the named version, scope, evidence and limits.
const a = acceptance('PA-1', 'R-OWN', BUILD_A)
const first = await owner({ productAcceptances: [a] }, record.rev, 'op-a')
assert.notEqual(first?.ok, false, `the owner acceptance write was refused: ${JSON.stringify(first)}`)
let stored = current().productAcceptances ?? []
assert.equal(stored.filter((entry) => entry.id === 'PA-1').length, 1, 'the owner outcome is one separate record')
const pa1 = stored.find((entry) => entry.id === 'PA-1')
for (const field of ['version', 'buildHash', 'scope', 'runs', 'verdict', 'limitations', 'returnTo']) assert.ok(pa1[field] !== undefined, `the owner outcome carries ${field}`)
assert.equal(pa1.buildHash, BUILD_A, 'the outcome names the accepted build')

// 2. A stale view writes no consent; the previous record stays.
const beforeStale = current()
const stale = await owner({ productAcceptances: [...stored, acceptance('PA-STALE', 'R-OWN', BUILD_A)] }, record.rev, 'op-stale')
assert.equal(stale?.ok, false, 'a write from a stale revision must be refused')
assert.ok(typeof stale.code === 'string' && stale.code !== '' && typeof stale.message === 'string' && stale.message !== '', 'a stale view reports the divergence instead of silently refusing')
assert.deepEqual(current(), beforeStale, 'the stale view changed the record')
const staleNow = await owner({ productAcceptances: [...stored, acceptance('PA-STALE', 'R-OWN', BUILD_A)] }, beforeStale.rev, 'op-stale-2')
assert.equal(staleNow?.ok, false, 'a stale consent is refused even with a new operation id')
assert.deepEqual(current(), beforeStale, 'the refused stale consent left the record untouched')

// 3. A safe repeat by operationId writes no false consent and no duplicate.
const beforeRepeat = current()
const repeat = await owner({ productAcceptances: [a] }, record.rev, 'op-a')
assert.notEqual(repeat?.ok, false, `the repeat of the committed operation was refused: ${JSON.stringify(repeat)}`)
assert.deepEqual(current(), beforeRepeat, 'the repeat changed the record or its revision')
assert.equal((current().productAcceptances ?? []).filter((entry) => entry.id === 'PA-1').length, 1, 'the repeat did not duplicate the owner outcome')

// 4. Changing the build or the agreed scope cannot transfer the acceptance; the old record stays.
writeMeasurement(cwd, RUNNING_B)
const rev2 = current().rev
const changedBuild = await owner({ productAcceptances: [{ ...pa1, buildHash: BUILD_B }] }, rev2, 'op-b1')
assert.equal(changedBuild?.ok, false, 'the same owner outcome cannot be moved to another build')
assert.equal((current().productAcceptances ?? []).find((entry) => entry.id === 'PA-1')?.buildHash, BUILD_A, 'the old accepted build stays in the record')
const changedScope = await owner({ productAcceptances: [{ ...pa1, scope: [{ requirementId: 'R-OWN', version: 2 }] }] }, rev2, 'op-b2')
assert.equal(changedScope?.ok, false, 'the same owner outcome cannot be moved to another agreed scope')
assert.deepEqual((current().productAcceptances ?? []).find((entry) => entry.id === 'PA-1')?.scope, pa1.scope, 'the old agreed scope stays in the record')

// 5. Another build/scope is a new acceptance; the old outcome remains in history.
const b = acceptance('PA-2', 'R-OWN', BUILD_B)
const second = await owner({ productAcceptances: [...(current().productAcceptances ?? []), b] }, current().rev, 'op-c')
assert.notEqual(second?.ok, false, `the new owner acceptance was refused: ${JSON.stringify(second)}`)
const all = current().productAcceptances ?? []
assert.ok(all.some((entry) => entry.id === 'PA-1' && entry.buildHash === BUILD_A), 'the old owner outcome stays in history')
assert.ok(all.some((entry) => entry.id === 'PA-2' && entry.buildHash === BUILD_B), 'the new owner outcome is stored beside the old one')


// 6. An adjacent consent stays valid when another owner outcome is recorded.
const adjacent = await owner({ productAcceptances: [...(current().productAcceptances ?? []), acceptance('PA-3', 'R-OWN2', BUILD_B)] }, current().rev, 'op-d')
assert.notEqual(adjacent?.ok, false, `the adjacent owner consent was refused: ${JSON.stringify(adjacent)}`)
assert.ok((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-1'), 'the earlier consent stays valid beside the new one')
assert.ok((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-3' && entry.scope[0].requirementId === 'R-OWN2'), 'the adjacent consent names its own requirement')

// 7. An absent item does not delete a stored owner outcome.
const beforeEmpty = current()
await owner({ productAcceptances: [] }, beforeEmpty.rev, 'op-empty')
assert.ok((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-1'), 'a patch with an empty list does not delete the stored acceptance')
assert.ok((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-3'), 'the adjacent consent is not deleted by absence')

// 8. A rejected approval does not come back as approved on a later write.
const revApproval = current().rev
const rejected = await owner({ approvals: [{ id: 'AP-X', requirementId: 'R-OWN2', decision: 'rejected', at: '2026-12-16T00:15:00.000Z', by: 'owner' }] }, revApproval, 'op-x1')
assert.notEqual(rejected?.ok, false, `the owner could record a rejected approval: ${JSON.stringify(rejected)}`)
const revived = await owner({ approvals: [{ id: 'AP-X', requirementId: 'R-OWN2', decision: 'approved', at: '2026-12-16T00:16:00.000Z', by: 'owner' }] }, current().rev, 'op-x2')
assert.equal(revived?.ok, false, 'a rejected approval cannot be turned into approved under the same id')
assert.equal((current().approvals ?? []).find((entry) => entry.id === 'AP-X')?.decision, 'rejected', 'the rejected approval stays rejected')

// 9. A failed write leaves no false consent; a repeat with the same operationId completes once.
const revFail = current().rev
const incomplete = await owner({ productAcceptances: [...(current().productAcceptances ?? []), { id: 'PA-F', decision: 'accepted', scope: [{ requirementId: 'R-OWN', version: 1 }] }] }, revFail, 'op-fail')
assert.equal(incomplete?.ok, false, 'an incomplete acceptance is refused')
assert.equal((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-F'), false, 'the failed write left no partial consent')
const retried = await owner({ productAcceptances: [...(current().productAcceptances ?? []), acceptance('PA-F', 'R-OWN3', BUILD_B)] }, revFail, 'op-fail')
assert.notEqual(retried?.ok, false, `the safe repeat after the failed write was refused: ${JSON.stringify(retried)}`)
assert.equal((current().productAcceptances ?? []).filter((entry) => entry.id === 'PA-F').length, 1, 'the repeat leaves exactly one consent and no duplicate')


// 10. A real write failure (the record directory is read-only) leaves no partial consent and no
// false success; restoring the directory and repeating the same operationId completes once.
const recordDir = join(cwd, 'docs', 'analysis')
const revIo = current().rev
chmodSync(recordDir, 0o555)
let ioFailed
try {
  ioFailed = await owner({ productAcceptances: [...(current().productAcceptances ?? []), acceptance('PA-IO', 'R-OWN4', BUILD_B)] }, revIo, 'op-io')
} catch (error) {
  ioFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(recordDir, 0o755)
assert.equal(ioFailed?.ok, false, 'a real write failure is not reported as success')
assert.equal((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-IO'), false, 'the failed write left no partial consent')
const retriedIo = await owner({ productAcceptances: [...(current().productAcceptances ?? []), acceptance('PA-IO', 'R-OWN4', BUILD_B)] }, revIo, 'op-io')
assert.notEqual(retriedIo?.ok, false, `the repeat after the real write failure was refused: ${JSON.stringify(retriedIo)}`)
assert.equal((current().productAcceptances ?? []).filter((entry) => entry.id === 'PA-IO').length, 1, 'the repeat after the failure leaves exactly one consent')
assert.equal((current().productAcceptances ?? []).some((entry) => entry.id === 'PA-1'), true, 'the earlier consents survived the failed write')

console.log(JSON.stringify({ ok: true, check: 'h03-versions', copied: cwd, outcomes: (current().productAcceptances ?? []).map((entry) => [entry.id, entry.buildHash]), staleRefused: stale?.code ?? true, repeatOk: repeat?.ok, changedBuildRefused: changedBuild?.code ?? true, retryOk: retried?.ok, writeFailure: ioFailed?.code, writeRetryOk: retriedIo?.ok }))

if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-2'] }))
