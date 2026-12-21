/*
PURPOSE   H05 AC-1: compatible cases share preparation by preparationId, a failed shared preparation
          leaves affected rows with runId:null and no shared success, causeId exists only when both
          preparation and probe fail, and one investigation per causeId exists on the board even
          when that task is closed.
INPUTS    Synthetic case records, the runner preparation API with a fake executor, and a disposable
          taskboard board with one closed task carrying a causeId.
OUTPUTS   exit 0 with an ok line when the preparation and cause rules hold, exit 1 at first failure.
KEYWORDS  H05, preparationId, causeId, probe, affected, runId null, one investigation
*/
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeFileSync as write } from 'node:fs'
import { preparationGroups, runPreparations, preparationRecords } from '../../../plugins/test-cases/lib/runner.mjs'
import { createService } from '../../../plugins/taskboard/taskboard.mjs'

const checks = [{ metric: 'a', op: '==', threshold: 1 }, { metric: 'b', op: '==', threshold: 1 }]
const prep = { buildKind: 'local', buildHash: 'hash-1', prepareCommand: 'prep-fail', probe: { command: 'probe-fail' } }
const record = (id, preparation = prep, checkList = checks) => ({ id, caseVersion: 'v-' + id, preparation, checks: checkList })
const records = [record('c1'), record('c2'), record('c3', null)]

const groups = preparationGroups(records, '/tmp/workspace', 'suite-1')
const shared = groups.find((group) => group.caseIds.includes('c1'))
assert.deepEqual(shared?.caseIds, ['c1', 'c2'], 'cases with the same measured preparation share one group')
assert.equal(shared.preparationId.length, 64, 'the group has a derived preparationId')
assert.ok(groups.some((group) => group.caseIds.length === 1 && group.caseIds[0] === 'c3'), 'a case without a measured build is isolated')

const workspace = mkdtempSync(join(tmpdir(), 'h05-preparation-'))
const dir = join(workspace, 'docs', 'cases')
mkdirSync(dir, { recursive: true })
const makeExecutor = ({ prepOk, probeOk }) => async (command) => ({
  exitCode: command === 'prep-fail' ? (prepOk ? 0 : 1) : command === 'probe-fail' ? (probeOk ? 0 : 1) : 1,
  stdout: '', stderr: '', timedOut: false,
})

const failed = await runPreparations({ workspace, dir, records, suiteId: 'suite-fail', executor: makeExecutor({ prepOk: false, probeOk: false }) })
assert.equal(failed.entries.length, 2, 'two compatible groups: the shared measured group and the isolated case')
const sharedEntry = failed.entries.find((entry) => entry.caseIds.includes('c1'))
assert.ok(sharedEntry.causeId?.startsWith('preparation:'), 'a failed preparation with a failed probe names a confirmed cause')
assert.equal(failed.entries.find((entry) => entry.caseIds.includes('c3')).causeId, null, 'a group without a probe has no confirmed cause')
const prepRows = preparationRecords(dir, sharedEntry.causeId)
assert.equal(prepRows.length, 1, 'one immutable preparation record exists for the cause')
const affected = prepRows[0].affected
assert.equal(affected.length, 4, 'each check of both cases has an affected row')
assert.ok(affected.every((row) => row.runId === null), 'the failed shared preparation records no run success (runId null)')
assert.ok(affected.every((row) => row.preparationId === sharedEntry.preparationId), 'the affected rows name the shared preparation')
assert.ok(affected.every((row) => typeof row.checkId === 'string'), 'the affected rows name each checkId')
const sharedRecord = JSON.parse(JSON.stringify(prepRows[0]))
assert.equal(sharedRecord.affected.some((row) => row.runId !== null), false, 'no case in the shared preparation has a runId')

const probeOnly = await runPreparations({ workspace: mkdtempSync(join(tmpdir(), 'h05-prep-probe-')), dir: join(mkdtempSync(join(tmpdir(), 'h05-prep-probe-dir-')), 'docs', 'cases'), records: [record('p1')], suiteId: 'probe-ok', executor: makeExecutor({ prepOk: false, probeOk: true }) })
assert.equal(probeOnly.entries[0].causeId, null, 'a failed preparation with a passing probe is not a confirmed cause')
const prepOnly = await runPreparations({ workspace: mkdtempSync(join(tmpdir(), 'h05-prep-only-')), dir: join(mkdtempSync(join(tmpdir(), 'h05-prep-only-dir-')), 'docs', 'cases'), records: [record('p2')], suiteId: 'prep-ok', executor: makeExecutor({ prepOk: true, probeOk: false }) })
assert.equal(prepOnly.entries[0].causeId, null, 'a failing probe without a failed preparation is not a confirmed cause')

const boardDir = mkdtempSync(join(tmpdir(), 'h05-cause-board-'))
mkdirSync(join(boardDir, '.dsh'), { recursive: true })
const boardPath = join(boardDir, '.dsh', 'taskboard.json')
writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 3, tasks: [{ id: 'TASK-CAUSE', revision: 1, title: 'Investigate the environment cause', status: 'done', priority: 'normal', chatId: 'chat-1', causeId: 'preparation:c1', createdAt: '2026-12-19T00:00:00.000Z', updatedAt: '2026-12-19T00:00:00.000Z' }] }, null, 2) + '\n')
const service = createService({ file: boardPath }, { warn() {}, info() {} })
const second = service.create(boardDir, { title: 'Second investigation for the same cause', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', causeId: 'preparation:c1' })
assert.equal(second.id, 'TASK-CAUSE', 'a second task with the same causeId returns the existing closed investigation')
assert.equal(second.status, 'done', 'the returned investigation is the closed task, not a new one')
const fresh = service.create(boardDir, { title: 'Another cause', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', causeId: 'preparation:c2' })
assert.notEqual(fresh.id, 'TASK-CAUSE', 'a different cause creates its own investigation')

console.log(JSON.stringify({ ok: true, check: 'h05-preparation', workspace, groups: groups.length, sharedCases: shared.caseIds, preparationId: shared.preparationId, causeId: sharedEntry.causeId, affected: affected.length, allRunIdNull: affected.every((row) => row.runId === null), probeOnlyCause: probeOnly.entries[0].causeId, prepOnlyCause: prepOnly.entries[0].causeId, reuseTask: second.id, newTask: fresh.id }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1'] }))
