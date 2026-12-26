/*
PROOF: a case stores the criteria its driver measured, and one run can prove all of them
Behavior: parseSummary reads CASE_SUMMARY.coveredCriterionIds; recordRun stores it on the case
  (criterionId stays the first); admitCloseRuns reads case.coveredCriterionIds, so a three-criteria
  requirement is proven by one run whose summary named all three; a case without the field falls
  back to [criterionId].
Fails when: coverage stays a caller argument, a run covers only its first criterion, or a case
  without coveredCriterionIds loses the fallback.
Production path: plugins/test-cases/lib/checks.mjs (parseSummary), lib/runner.mjs (run,
  recordRun), plugins/analysis/store.mjs (admitCloseRuns).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseSummary } from '../../plugins/test-cases/lib/checks.mjs'
import { recordRun } from '../../plugins/test-cases/lib/runner.mjs'
import { independentService, ownerDocument } from '../../plugins/analysis/test/proof-fixture.mjs'
import { createTools } from '../../plugins/test-cases/test-cases.mjs'
const verifyVerdict = (cwd, id, revision, verdicts, command = 'node --test test.mjs') => createTools({ dir: 'docs/cases' }).case_verify.execute({ id, expectedRevision: revision, passed: true, evidence: { command, output: 'ok', exitCode: 0, cwd }, verdicts }, { agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } }).then((result) => assert.equal(result.ok, true, JSON.stringify(result)))
const hash = (text) => createHash('sha256').update(text).digest('hex')
// Current contract (CT-INDEPENDENCE): evidence is admitted only through the case library verdict.
const service = () => independentService()

test('the driver summary becomes the case coverage, with criterionId first', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'b21-summary-'))
  const summaryPath = join(cwd, 'summary.json')
  await writeFile(summaryPath, JSON.stringify({ metrics: { checks: 3 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }) + '\n')
  assert.deepEqual(parseSummary(summaryPath).coveredCriterionIds, ['AC-1', 'AC-2', 'AC-3'])
  const caseRecord = { id: 'case-1', criterionId: 'AC-1', runs: [] }
  const folded = recordRun(caseRecord, {
    workspace: cwd,
    mode: 'green',
    attempt: { passed: true, attempts: [{ run: { runId: 'RUN-1', exitCode: 0, checks: [], artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] } }] },
  })
  assert.deepEqual(folded.record.coveredCriterionIds, ['AC-1', 'AC-2', 'AC-3'])
  assert.equal(folded.record.criterionId, 'AC-1')
})
async function record(covered) {
  const cwd = await mkdtemp(join(tmpdir(), 'b21-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'case-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  const code = 'x\n'
  const testCode = 't\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  const made = await service().upsert(cwd, {
    initiative: 'b21', patch: {
      title: 'B21', requestedSolution: 'coverage', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A.', acceptance: ['one', 'two', 'three'], capability: 'use', status: 'planned', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }, { id: 'AC-3', text: 'three' }] }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['x'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId: 'TASK-1' }
  const command = 'node --test test.mjs'
  await writeFile(join(cwd, 'docs', 'cases', 'case-1.json'), JSON.stringify({
    id: 'case-1', revision: 1, status: 'verified', automated: true, purpose: 'acceptance', testPath: 'test.mjs', testHash: hash(testCode),
    runCommand: command, surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', linkedTaskId: 'TASK-1',
    authorPreset: 'tester', authorRole: 'tester', failsWhen: 'a criterion is not measured', trigger: 'the fixture command',
    oracle: 'the fixture assertion', realism: 'a measured run of the real layout',
    lastVerified: { source: 'runner', runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', runBy },
    redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product-b21', head: 'wrong-head', runId: 'run-red', command, exitCode: 1 },
    ...(covered === undefined ? {} : { coveredCriterionIds: covered }),
    runs: [{ runId: 'RUN-1', mode: 'green', passed: true, exitCode: 0, head: 'green-head', runBy }],
  }) + '\n')
  await writeFile(join(cwd, 'docs', 'cases', 'runs', 'case-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode: 0, passed: true, commandSha256: hash(command),
    head: 'green-head', runBy, testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  await verifyVerdict(cwd, 'case-1', 1, [{ analysisRecord: 'b21', requirementId: 'FR1', taskId: 'TASK-1', runId: 'RUN-1' }])
  return cwd
}
test('one run with all three criteria proves the requirement; a case without the field falls back', async () => {
  const all = await record(['AC-1', 'AC-2', 'AC-3'])
  const out = service().recordEvidence(all, { taskId: 'TASK-1', runs: [{ caseId: 'case-1', runId: 'RUN-1' }] })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.deepEqual(out.proven, ['b21/FR1'], JSON.stringify(out))
  const fallback = await record(undefined)
  const onlyFirst = service().recordEvidence(fallback, { taskId: 'TASK-1', runs: [{ caseId: 'case-1', runId: 'RUN-1' }] })
  assert.equal(onlyFirst.ok, true, JSON.stringify(onlyFirst))
  assert.deepEqual(onlyFirst.proven, [], JSON.stringify(onlyFirst))
  const after = JSON.parse(await readFile(join(fallback, 'docs', 'analysis', 'b21.json'), 'utf8'))
  assert.equal(after.requirements[0].status, 'planned')
})
