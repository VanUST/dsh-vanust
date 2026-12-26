/*
PROOF: a close admits its covering run before refusing a still-planned requirement
Behavior: taskCloseRefusal on a traced task whose requirement is planned returns ok when the close
  carries one admissible run that covers every criterion; with no run it returns analysis_incomplete
  and leaves the requirement planned.
Fails when: the planned-status refusal fires before admitCloseRuns, so the only close that could
  prove the requirement is rejected as "still planned".
Production path: scripts/ledger/analysis/store.mjs (taskCloseRefusal).
*/
import { test } from 'node:test'
const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'
import { requirementVerdictOf } from '../../../scripts/ledger/test-cases/lib/acceptance.mjs'

const hash = (text) => createHash('sha256').update(text).digest('hex')
const service = () => createService({ verdict: (cwd, query) => requirementVerdictOf(cwd, query) }, { warn() {}, info() {} })

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'f4-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  const made = await service().upsert(cwd, { human: HUMAN_FIXTURE,
    initiative: 'f4', patch: {
      title: 'F4', requestedSolution: 'close', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A.', acceptance: ['one'], capability: 'The owner can use it.', status: 'planned', criteria: [{ id: 'AC-1', text: 'one' }] }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  await writeFile(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, testPath: 'test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', redFirst: { control: 'x' }, verdicts: [{ analysisRecord: 'f4', requirementId: 'FR1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1', passed: true, role: 'tester', sessionId: 'session-tester' }],
    runs: [{ runId: 'RUN-1', mode: 'green', passed: true, exitCode: 0 }],
  }) + '\n')
  await writeFile(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode: 0, passed: true,
    testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  return cwd
}

test('a covering run is admitted before the planned-status refusal', async () => {
  const cwd = await workspace()
  const run = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }
  const withRun = service().taskCloseRefusal(cwd, 'TASK-1', { runs: [run] })
  assert.equal(withRun.ok, true, JSON.stringify(withRun))
  const withoutRun = service().taskCloseRefusal(cwd, 'TASK-1')
  assert.equal(withoutRun.ok, false)
  assert.equal(withoutRun.code, 'analysis_incomplete', JSON.stringify(withoutRun))
  const record = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'f4.json'), 'utf8'))
  assert.equal(record.requirements[0].status, 'planned')
})
