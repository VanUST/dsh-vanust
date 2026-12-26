/*
PROOF: analysis admits a run that names a requirement's criterion in coveredCriterionIds.
Behavior: a case whose primary criterionId is AC-1 (FR1) and whose coveredCriterionIds include
  AC-2 proves FR2 when the close names its run; a case that names no criterion of FR2 is still
  refused with case_criterion_required.
Fails when: the admission check reads only criterionId, so a multi-requirement case proves one
  requirement and is refused for the other.
Production path: scripts/ledger/analysis/store.mjs (admitCloseRuns, taskCloseRefusal).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'
import { requirementVerdictOf } from '../../../scripts/ledger/test-cases/lib/acceptance.mjs'
const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const hash = (text) => createHash('sha256').update(text).digest('hex')
const service = () => createService({ verdict: (cwd, query) => requirementVerdictOf(cwd, query) }, { warn() {}, info() {} })

async function workspace(caseRecord) {
  const cwd = await mkdtemp(join(tmpdir(), 'covered-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  const made = await service().upsert(cwd, { human: HUMAN_FIXTURE, initiative: 'covered', patch: {
    title: 'Covered', requestedSolution: 'close', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
    process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    invariants: [{ id: 'I-1', text: 'one' }],
    requirements: [
      { id: 'FR1', kind: 'FR', text: 'One.', acceptance: ['one'], capability: 'The owner can use one.', status: 'planned', criteria: [{ id: 'AC-1', text: 'one' }] },
      { id: 'FR2', kind: 'FR', text: 'Two.', acceptance: ['two'], capability: 'The owner can use two.', status: 'planned', criteria: [{ id: 'AC-2', text: 'two' }] },
    ],
    trace: [
      { requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] },
      { requirementId: 'FR2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-2', evidence: [] }] },
    ],
    sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  await writeFile(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, testPath: 'test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', coveredCriterionIds: caseRecord.covered, linkedTaskId: caseRecord.linkedTaskId ?? null, verdicts: [{ analysisRecord: 'covered', requirementId: 'FR2', taskId: 'TASK-2', caseId: 'CASE-1', runId: 'RUN-1', passed: true, role: 'tester', sessionId: 'session-tester' }],
    redFirst: { control: 'x' }, runs: [{ runId: 'RUN-1', mode: 'green', passed: true, exitCode: 0 }],
  }) + '\n')
  await writeFile(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode: 0, passed: true,
    testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  return cwd
}

test('a run covering AC-2 proves FR2 even when criterionId is AC-1', async () => {
  const cwd = await workspace({ covered: ['AC-1', 'AC-2'], linkedTaskId: 'TASK-2' })
  const run = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1', 'AC-2'] }
  const admitted = service().taskCloseRefusal(cwd, 'TASK-2', { runs: [run] })
  assert.equal(admitted.ok, true, JSON.stringify(admitted))
})

test('a case that names no criterion of FR2 is still refused', async () => {
  const cwd = await workspace({ covered: ['AC-1'], linkedTaskId: 'TASK-2' })
  const refused = service().taskCloseRefusal(cwd, 'TASK-2', { runs: [{ caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }] })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'case_criterion_required')
})
