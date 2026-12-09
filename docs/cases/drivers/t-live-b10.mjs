// Independent B10 (evidence bound to the measured bytes) driver.
// Drives the analysis service the way a close does: run.json carries testHash and surfaceFiles at
// run time; the evidence builds its fingerprint from those bytes; a surface changed before the close
// is refused with evidence_drift and nothing is written; a failed green-mode run makes the
// requirement violated. The named limits: runs recorded before this change carry no testHash or
// surfaceFiles, and a wrong-product red does not set violated (only a failed green-mode run does).
// Run: node docs/cases/drivers/t-live-b10.mjs
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'
import { runVerdictOf } from '../../../plugins/test-cases/lib/acceptance.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const hash = (text) => createHash('sha256').update(text).digest('hex')
const logger = { warn() {}, info() {} }
const service = () => createService({ independence: (cwd, input) => runVerdictOf(cwd, input) }, logger)
const code = 'export const a = 1\n'
const testCode = 'test\n'
const expectedBuild = (testHash, surfaceFiles) => createHash('sha256').update(JSON.stringify({ testHash, surfaceFiles })).digest('hex')

async function workspace({ exitCode = 0, passed = true, mode = 'green' } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'b10-driver-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  mkdirSync(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1'), { recursive: true })
  mkdirSync(join(cwd, 'src'), { recursive: true })
  const ownerText = '## R\n\nThe owner wants the requirement.\n'
  writeFileSync(join(cwd, 'src', 'a.js'), code)
  writeFileSync(join(cwd, 'test.mjs'), testCode)
  writeFileSync(join(cwd, 'docs', 'OWNER-BRIEF.md'), ownerText)
  writeFileSync(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, purpose: 'acceptance', testPath: 'test.mjs', runCommand: 'node test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', coveredCriterionIds: ['AC-1'],
    linkedTaskId: 'TASK-1', authorPreset: 'tester', authorRole: 'tester',
    lastVerified: { source: 'runner', runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' } },
    failsWhen: 'the bytes drift from the run', trigger: 'a close after a surface edit', oracle: 'the evidence contract', realism: 'the analysis store and the case library',
    revision: 1, createdAt: '2026-12-03T10:00:00.000Z', updatedAt: '2026-12-03T10:00:00.000Z',
    redFirst: { source: 'wrong-product', runId: 'RUN-0', exitCode: 1, cwd: '/tmp/wrong-product-fixture', head: 'wrong-head' },
    runs: [{ runId: 'RUN-1', mode, passed, exitCode, runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' } }],
  }) + '\n')
  writeFileSync(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', mode, exitCode, passed,
    runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' }, commandSha256: hash('node test.mjs'),
    testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  const made = await service().upsert(cwd, {
    initiative: 'bytes',
    patch: {
      title: 'Bytes',
      requestedSolution: 'Bind proof to bytes.',
      businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], capability: 'The owner can use it.', status: 'unverified', source: { by: 'owner', quote: 'The owner wants the requirement.', kind: 'document', document: { path: 'docs/OWNER-BRIEF.md', sha256: hash(ownerText), section: '## R' } } }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  return { cwd, made }
}
const run = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }

// AC-1: the evidence carries the fingerprint of the measured test and surface bytes.
const a = await workspace()
const ok = service().recordEvidence(a.cwd, { taskId: 'TASK-1', implementerPreset: 'backend', runs: [run] })
check('the green run is admitted', ok?.ok === true && JSON.stringify(ok?.proven) === JSON.stringify(['bytes/FR1']), JSON.stringify(ok))
const readA = service().read(a.cwd, { initiative: 'bytes' }).record
const evidenceA = readA.trace[0].tasks[0].evidence[0]
const measured = JSON.parse(readFileSync(join(a.cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json'), 'utf8'))
check('the evidence carries the measured build hash', evidenceA?.build?.kind === 'tree' && evidenceA?.build?.hash === expectedBuild(measured.testHash, measured.surfaceFiles), JSON.stringify(evidenceA?.build))
check('the run measured the test and the surface code', typeof measured.testHash === 'string' && measured.testHash === hash(testCode) && Array.isArray(measured.surfaceFiles) && measured.surfaceFiles.some((entry) => entry.path === 'src/a.js' && entry.sha256 === hash(code)), JSON.stringify({ testHash: measured.testHash, files: measured.surfaceFiles }))

// AC-2: a surface changed after the run refuses the close and writes nothing.
const before = service().read(a.cwd, { initiative: 'bytes' }).record
writeFileSync(join(a.cwd, 'src', 'a.js'), 'export const a = 2\n')
const drift = service().recordEvidence(a.cwd, { taskId: 'TASK-1', implementerPreset: 'backend', runs: [run] })
check('a changed surface refuses the close', drift?.code === 'evidence_drift', JSON.stringify(drift))
const after = service().read(a.cwd, { initiative: 'bytes' }).record
check('the drift close writes nothing', JSON.stringify(after.trace) === JSON.stringify(before.trace) && JSON.stringify(after.requirements) === JSON.stringify(before.requirements), '')

// AC-3: a failed green-mode run makes the requirement violated; a wrong-product red does not.
const b = await workspace({ exitCode: 1, passed: false })
const violated = service().recordEvidence(b.cwd, { taskId: 'TASK-1', implementerPreset: 'backend', runs: [run] })
check('a failed green run makes the requirement violated', violated?.ok === true && JSON.stringify(violated?.violated) === JSON.stringify(['bytes/FR1']), JSON.stringify(violated))
const readB = JSON.parse(readFileSync(join(b.cwd, 'docs', 'analysis', 'bytes.json'), 'utf8'))
check('the requirement is violated and the evidence keeps the failure', readB.requirements[0]?.status === 'violated' && readB.trace[0].tasks[0].evidence[0]?.exitCode === 1, JSON.stringify({ status: readB.requirements[0]?.status, exitCode: readB.trace[0].tasks[0].evidence[0]?.exitCode }))
const red = await workspace({ exitCode: 1, passed: false, mode: 'red' })
const redResult = service().recordEvidence(red.cwd, { taskId: 'TASK-1', implementerPreset: 'backend', runs: [run] })
const readRed = JSON.parse(readFileSync(join(red.cwd, 'docs', 'analysis', 'bytes.json'), 'utf8'))
check('a wrong-product red does not set violated', !(Array.isArray(redResult?.violated) && redResult.violated.length > 0) && readRed.requirements[0]?.status !== 'violated', JSON.stringify({ result: redResult, status: readRed.requirements[0]?.status }))

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
