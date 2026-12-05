/*
PROOF: evidence is bound to the measured bytes, surface drift refuses, and a live red makes violated
Behavior: run.json records testHash and surfaceFiles at run time; analysis evidence builds its
  fingerprint from those; recordEvidence refuses with evidence_drift when a surface byte changed
  before the close; a green-mode run that FAILED writes evidence and sets the requirement violated.
Fails when: evidence only names case/run, a changed surface still proves, or a failed live run is
  silently skipped or marked proven.
Production path: plugins/test-cases/lib/runner.mjs (run.json testHash/surfaceFiles) and
  plugins/analysis/store.mjs (treeBuildOf, admitCloseRuns, recordEvidence).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../plugins/analysis/store.mjs'

const hash = (text) => createHash('sha256').update(text).digest('hex')
const logger = { warn() {}, info() {} }
const service = () => createService({}, logger)

async function workspace({ exitCode = 0, passed = true } = {}) {
  const cwd = await mkdtemp(join(tmpdir(), 'b10-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  await writeFile(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, testPath: 'test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', redFirst: { control: 'x' },
    runs: [{ runId: 'RUN-1', mode: 'green', passed, exitCode }],
  }) + '\n')
  await writeFile(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode, passed,
    testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  const made = await service().upsert(cwd, {
    initiative: 'bytes', patch: {
      title: 'Bytes', requestedSolution: 'Bind proof to bytes.', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], capability: 'The owner can use it.', status: 'unverified' }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, made }
}

const run = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }

test('evidence carries the measured fingerprint and a changed surface refuses the close', async () => {
  const { cwd } = await workspace()
  const ok = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(ok.ok, true, JSON.stringify(ok))
  assert.deepEqual(ok.proven, ['bytes/FR1'])
  const read = service().read(cwd, { initiative: 'bytes' }).record
  const evidence = read.trace[0].tasks[0].evidence[0]
  assert.match(evidence.build.hash, /^[0-9a-f]{64}$/)
  await writeFile(join(cwd, 'src', 'a.js'), 'export const a = 2\n')
  const drift = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(drift.code, 'evidence_drift', JSON.stringify(drift))
})

test('a live green-mode failure makes the requirement violated', async () => {
  const { cwd } = await workspace({ exitCode: 1, passed: false })
  const result = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.violated, ['bytes/FR1'])
  const read = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'bytes.json'), 'utf8'))
  assert.equal(read.requirements[0].status, 'violated')
  assert.equal(read.trace[0].tasks[0].evidence[0].exitCode, 1)
})
