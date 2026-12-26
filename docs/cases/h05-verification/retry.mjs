/*
PURPOSE   H05 AC-1: case_retry/retryAffected by causeId runs only open affected versions, a changed
          case version is measured as the new full set, the old preparation rows keep runId:null, a
          successful retry clears only the checkIds it measured, and a failed shared preparation
          never turns into a common success.
INPUTS    A disposable case library with two cases sharing a preparation, the runner preparation
          API, a fake executor that can fail the preparation/probe and then recover, and a direct
          recordRun fold for selective checkId clearing.
OUTPUTS   exit 0 with an ok line when the retry rules hold, exit 1 at first failure.
KEYWORDS  H05, retryAffected, causeId, caseVersion, checkId, runId null, full set
*/
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runPreparations, retryAffected, preparationRecords, recordRun } from '../../../plugins/test-cases/lib/runner.mjs'
import { readCase, writeCase } from '../../../plugins/test-cases/lib/store.mjs'
import { caseVersionOf } from '../../../plugins/test-cases/lib/schema.mjs'

const workspace = mkdtempSync(join(tmpdir(), 'h05-retry-'))
const dir = join(workspace, 'docs', 'cases')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 't1-test.mjs'), '// t1 v1\n')
writeFileSync(join(dir, 't2-test.mjs'), '// t2 v1\n')
const preparation = { buildKind: 'local', buildHash: 'hash-1', prepareCommand: 'prep-fail', probe: { command: 'probe-fail' } }
const base = (id, testPath, checks) => ({ id, title: id, status: 'unverified', createdAt: '2026-12-19T00:00:00.000Z', updatedAt: '2026-12-19T00:00:00.000Z', revision: 1, automated: true, purpose: 'acceptance', source: 'agent', testPath, runCommand: 'run-' + id, checks, surfaceFiles: [], preparation, runs: [], history: [] })
const c1 = { ...base('c1', 'docs/cases/t1-test.mjs', [{ metric: 'ok', op: '==', threshold: 1 }]) }
const c2 = { ...base('c2', 'docs/cases/t2-test.mjs', [{ metric: 'ok', op: '==', threshold: 1 }, { metric: 'two', op: '==', threshold: 1 }]) }
c1.caseVersion = caseVersionOf(c1, workspace)
c2.caseVersion = caseVersionOf(c2, workspace)
writeCase(dir, c1)
writeCase(dir, c2)
const records = [c1, c2]

let recovered = false
let prepCalls = 0
let caseRuns = 0
const executor = async (command, options = {}) => {
  if (command === 'prep-fail') { prepCalls += 1; return { exitCode: recovered ? 0 : 1, stdout: '', stderr: '', timedOut: false } }
  if (command === 'probe-fail') return { exitCode: recovered ? 0 : 1, stdout: '', stderr: '', timedOut: false }
  if (command === 'run-c1' || command === 'run-c2') {
    caseRuns += 1
    writeFileSync(options.env.CASE_SUMMARY, JSON.stringify({ metrics: command === 'run-c1' ? { ok: 1 } : { ok: 1, two: 1 } }))
    return { exitCode: 0, stdout: 'ok', stderr: '', timedOut: false }
  }
  return { exitCode: 1, stdout: '', stderr: 'unknown command', timedOut: false }
}

const first = await runPreparations({ workspace, dir, records, suiteId: 'suite-1', executor })
const causeId = first.entries[0].causeId
assert.ok(causeId?.startsWith('preparation:'), 'the failed preparation with failed probe names the cause')
assert.equal(first.entries[0].caseIds.length, 2, 'both cases share the preparation')
const oldRecord = preparationRecords(dir, causeId)[0]
assert.equal(oldRecord.affected.length, 3, 'affected rows cover every check of both cases')
assert.ok(oldRecord.affected.every((row) => row.runId === null), 'the shared failure records no run success')
assert.equal(readCase(dir, 'c1').record.lastRun ?? null, null, 'the shared failure runs neither case')

// A changed definition: t2 is a new version and must be measured as the full new set.
writeFileSync(join(dir, 't2-test.mjs'), '// t2 v2 changed\n')
recovered = true
const retried = await retryAffected({ workspace, dir, causeId, executor })
assert.equal(retried.ok, true, 'the retry after recovery succeeds: ' + JSON.stringify(retried))
assert.notEqual(retried.preparationId, oldRecord.preparationId, 'the retry writes a new preparationId')
const byId = new Map(retried.cases.map((entry) => [entry.id, entry]))
assert.equal(byId.get('c1').matchedVersion, true, 'the unchanged case matches its recorded version')
assert.equal(byId.get('c2').matchedVersion, false, 'the changed case is a different version')
assert.equal(byId.get('c1').passed, true, 'the unchanged case is measured green')
assert.equal(byId.get('c2').passed, true, 'the changed case is measured green as the full new set')
const rowsAfter = preparationRecords(dir, causeId)
const oldAfter = rowsAfter.find((row) => row.preparationId === oldRecord.preparationId)
assert.ok(oldAfter.affected.every((row) => row.runId === null), 'the old preparation rows stay with runId:null')
const retryRecord = rowsAfter.find((row) => row.preparationId === retried.preparationId)
assert.ok(retryRecord.affected.every((row) => row.runId !== null), 'the new preparation rows carry the retry runId')
assert.equal(retryRecord.affected.length, 3, 'the retry names every affected checkId')
assert.equal(retryRecord.preparation.command, 'prep-fail', 'the retry records the group prepareCommand')
assert.equal(retryRecord.preparation.exitCode, 0, 'the retry records the preparation result')
assert.equal(retryRecord.preparation.ok, true, 'the successful preparation is recorded as success')
assert.equal(readCase(dir, 'c1').record.needsReverification ?? null, null, 'the matched version clears its environment mark')
assert.equal(readCase(dir, 'c2').record.needsReverification ?? null, null, 'the new full version clears its old-version marks')
assert.equal(readCase(dir, 'c2').record.runs.at(-1).passed, true, 'the new version has its own measured run')
assert.equal(readCase(dir, 'c1').record.runs.at(-1).passed, true, 'the matched version has its retry run')
assert.equal(prepCalls, 2, 'the retry ran the shared prepareCommand once before both cases')
assert.equal(caseRuns, 2, 'both cases ran once')
// THE SECOND RETRY AFTER SUCCESS: the old rows are still runId:null, but a later successful
// run by causeId+caseId+caseVersion+checkId closes them; nothing runs and RETRY_NOTHING is named.
const second = await retryAffected({ workspace, dir, causeId, executor })
assert.equal(second.ok, false, 'a second retry after success is refused')
assert.equal(second.code, 'RETRY_NOTHING', 'the refusal names RETRY_NOTHING')
assert.equal(caseRuns, 2, 'the second retry ran no case')
assert.equal(prepCalls, 2, 'the second retry ran no preparation')

// Selective clearing: a passed check clears only its own checkId, another checkId survives.
const mark = { at: '2026-12-19T00:00:00.000Z', version: 'v', runId: 'r-env', causeId: 'preparation:x', preparationId: 'p', caseVersion: 'cv-mark', affected: [{ caseId: 'c-mark', caseVersion: 'cv-mark', checkId: '0', runId: null }, { caseId: 'c-mark', caseVersion: 'cv-mark', checkId: '1', runId: null }] }
const marked = { ...base('c-mark', 'docs/cases/t1-test.mjs', [{ metric: 'a', op: '==', threshold: 1 }, { metric: 'b', op: '==', threshold: 1 }]), caseVersion: 'cv-mark', status: 'verified', needsReverification: mark, redFirst: { at: '2026-12-19T00:00:00.000Z', runId: 'r-red', exitCode: 1, source: 'wrong-product' } }
const attempt = { passed: true, attempts: [{ run: { runId: 'r-retry', at: '2026-12-19T00:00:00.000Z', mode: 'green', exitCode: 0, checks: [{ name: '0', metric: 'a', pass: true, passed: true }], caseVersion: 'cv-mark', passed: true, metrics: { a: 1 } } }], metrics: { a: { median: 1 } } }
const folded = recordRun(marked, { workspace, attempt, mode: 'green' })
assert.deepEqual(folded.record.needsReverification.affected.map((row) => row.checkId), ['1'], 'only the passed checkId is cleared; the other mark survives')

console.log(JSON.stringify({ ok: true, check: 'h05-retry', workspace, causeId, preparationId: oldRecord.preparationId, retryPreparationId: retried.preparationId, cases: retried.cases.map((entry) => ({ id: entry.id, matched: entry.matchedVersion, passed: entry.passed })), oldRowsNull: oldAfter.affected.every((row) => row.runId === null), newRowsRuns: retryRecord.affected.length, remainingMark: folded.record.needsReverification.affected.map((row) => row.checkId) }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1'] }))
