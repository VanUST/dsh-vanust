/*
PROOF: refactoring keeps the criterion set and needs green before and after; respecification is refused as a refactor
Behavior: service.change mode refactor refuses a changed criterion (refactor_criteria_changed), needs
  a green run already recorded (refactor_green_before_required) and an admitted green after run
  (refactor_green_after_required), then keeps the proof and reports greenBefore/greenAfter; the same
  criteria change with mode change returns unverified with the impact report.
Fails when: a criterion change is accepted as a refactor, green before/after are not required, or a
  refactor clears a proven requirement.
Production path: plugins/analysis/store.mjs (change mode branch) and plugins/analysis/analysis.mjs
  (analysis_change parameters).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../plugins/analysis/store.mjs'

const hash = (text) => createHash('sha256').update(text).digest('hex')
const service = () => createService({}, { warn() {}, info() {} })
const runRef = (runId) => ({ caseId: 'CASE-1', runId, coveredCriterionIds: ['AC-1'] })

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'b18-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-2'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  await writeFile(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, testPath: 'test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', redFirst: { control: 'x' },
    runs: [{ runId: 'RUN-1', mode: 'green', passed: true, exitCode: 0 }, { runId: 'RUN-2', mode: 'green', passed: true, exitCode: 0 }],
  }) + '\n')
  for (const runId of ['RUN-1', 'RUN-2']) {
    await writeFile(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', runId, 'run.json'), JSON.stringify({
      runId, at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode: 0, passed: true,
      testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
    }) + '\n')
  }
  const made = await service().upsert(cwd, {
    initiative: 'refactor', patch: {
      title: 'Refactor', requestedSolution: 'refactor only', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], criteria: [{ id: 'AC-1', text: 'one' }], capability: 'The owner can use it.', status: 'unverified' }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  const before = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [runRef('RUN-1')] })
  assert.equal(before.ok, true, JSON.stringify(before))
  return { cwd, rev: service().read(cwd, { initiative: 'refactor' }).record.rev }
}

test('refactoring keeps the criteria and the proof, with green before and after', async () => {
  const { cwd, rev } = await workspace()
  const out = service().change(cwd, {
    initiative: 'refactor', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'same behaviour, new code',
    mode: 'refactor', criteria: [{ id: 'AC-1', text: 'one' }], afterRuns: [runRef('RUN-2')],
  })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.equal(out.mode, 'refactor')
  assert.equal(out.greenBefore, 1)
  assert.equal(out.greenAfter, 1)
  assert.equal(out.impact.criteriaChanged, false)
  assert.equal(out.status, 'proven')
  const record = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
  assert.equal(record.requirements[0].status, 'proven')
  assert.ok(record.trace[0].tasks[0].evidence.some((entry) => entry.runId === 'RUN-2'))
})

test('a changed criterion cannot be written as a refactor', async () => {
  const { cwd, rev } = await workspace()
  const before = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
  const out = service().change(cwd, {
    initiative: 'refactor', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'q', mode: 'refactor',
    criteria: [{ id: 'AC-2', text: 'different' }], afterRuns: [runRef('RUN-2')],
  })
  assert.equal(out.code, 'refactor_criteria_changed', JSON.stringify(out))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
  assert.equal(after.rev, before.rev)
})

test('refactoring without a green before or after is refused; respecification is a change', async () => {
  const { cwd, rev } = await workspace()
  const noAfter = service().change(cwd, {
    initiative: 'refactor', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'q', mode: 'refactor',
    criteria: [{ id: 'AC-1', text: 'one' }],
  })
  assert.equal(noAfter.code, 'refactor_green_after_required', JSON.stringify(noAfter))
  const respec = service().change(cwd, {
    initiative: 'refactor', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'new criterion', mode: 'change',
    criteria: [{ id: 'AC-2', text: 'different' }],
  })
  assert.equal(respec.ok, true, JSON.stringify(respec))
  assert.equal(respec.status, 'unverified')
  assert.equal(respec.impact.criteriaChanged, true)
})
