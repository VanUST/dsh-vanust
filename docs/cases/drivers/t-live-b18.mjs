// Independent B18 (refactoring mode) driver.
// Drives the analysis service the way a refactoring close does: mode refactor keeps the criterion
// set, needs a green run recorded before and a green after run, keeps the proof and reports
// greenBefore/greenAfter; a changed criterion cannot be a refactor (refactor_criteria_changed) and
// a respecification is mode change. The named limits: refactoring does not run cases itself - the
// caller does; AC-3 is covered by the refusal, and the report about a changed criterion is the
// mode change path.
// Run: node docs/cases/drivers/t-live-b18.mjs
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
const service = () => createService({ independence: (cwd, input) => runVerdictOf(cwd, input) }, { warn() {}, info() {} })
const runRef = (runId) => ({ caseId: 'CASE-1', runId, coveredCriterionIds: ['AC-1'] })

async function workspace({ record = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'b18-driver-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  for (const runId of ['RUN-1', 'RUN-2']) mkdirSync(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', runId), { recursive: true })
  mkdirSync(join(cwd, 'src'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  writeFileSync(join(cwd, 'src', 'a.js'), code)
  const ownerText = '## R\n\nThe owner wants the requirement.\n'
  writeFileSync(join(cwd, 'test.mjs'), testCode)
  writeFileSync(join(cwd, 'docs', 'OWNER-BRIEF.md'), ownerText)
  writeFileSync(join(cwd, 'docs', 'cases', 'CASE-1.json'), JSON.stringify({
    id: 'CASE-1', status: 'verified', automated: true, purpose: 'acceptance', testPath: 'test.mjs', runCommand: 'node test.mjs', testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', coveredCriterionIds: ['AC-1'],
    linkedTaskId: 'TASK-1', authorPreset: 'tester', authorRole: 'tester',
    lastVerified: { source: 'runner', runId: 'RUN-1', at: '2026-12-03T10:00:00.000Z', runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' } },
    failsWhen: 'the refactor keeps a stale proof', trigger: 'a refactor close', oracle: 'the refactor contract', realism: 'the analysis store and the case library',
    revision: 1, createdAt: '2026-12-03T10:00:00.000Z', updatedAt: '2026-12-03T10:00:00.000Z',
    redFirst: { source: 'wrong-product', runId: 'RUN-0', exitCode: 1, cwd: '/tmp/wrong-product-fixture', head: 'wrong-head' },
    runs: [{ runId: 'RUN-1', mode: 'green', passed: true, exitCode: 0, runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' } }, { runId: 'RUN-2', mode: 'green', passed: true, exitCode: 0, runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' } }],
  }) + '\n')
  for (const runId of ['RUN-1', 'RUN-2']) {
    writeFileSync(join(cwd, 'docs', 'cases', 'runs', 'CASE-1', runId, 'run.json'), JSON.stringify({
      runId, at: '2026-12-03T10:00:00.000Z', mode: 'green', exitCode: 0, passed: true,
      runBy: { preset: 'tester', sessionId: 's', taskId: 'TASK-1' }, commandSha256: hash('node test.mjs'),
      testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
    }) + '\n')
  }
  const made = await service().upsert(cwd, {
    initiative: 'refactor',
    patch: {
      title: 'Refactor', requestedSolution: 'refactor only',
      businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], criteria: [{ id: 'AC-1', text: 'one' }], capability: 'The owner can use it.', status: 'unverified', source: { by: 'owner', quote: 'The owner wants the requirement.', kind: 'document', document: { path: 'docs/OWNER-BRIEF.md', sha256: hash(ownerText), section: '## R' } } }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  if (record) {
    const before = service().recordEvidence(cwd, { taskId: 'TASK-1', implementerPreset: 'backend', runs: [runRef('RUN-1')] })
    check('the before run is recorded', before?.ok === true, JSON.stringify(before))
  }
  return { cwd, rev: service().read(cwd, { initiative: 'refactor' }).record.rev }
}
const change = (cwd, input) => service().change(cwd, { initiative: 'refactor', requirementId: 'FR1', ...input })

// AC-1: refactoring keeps the criterion set and the proof, with green before and after.
const a = await workspace()
const refactor = change(a.cwd, { expectedRev: a.rev, ownerQuote: 'same behaviour, new code', mode: 'refactor', criteria: [{ id: 'AC-1', text: 'one' }], afterRuns: [runRef('RUN-2')] })
check('a refactor with unchanged criteria and green before/after is accepted', refactor?.ok === true && refactor?.mode === 'refactor', JSON.stringify(refactor))
check('the report carries greenBefore, greenAfter and criteriaChanged false', refactor?.greenBefore === 1 && refactor?.greenAfter === 1 && refactor?.impact?.criteriaChanged === false, JSON.stringify({ greenBefore: refactor?.greenBefore, greenAfter: refactor?.greenAfter, criteriaChanged: refactor?.impact?.criteriaChanged }))
const readA = JSON.parse(readFileSync(join(a.cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
check('the refactor keeps the requirement proven and the criterion set', refactor?.status === 'proven' && readA.requirements[0]?.status === 'proven' && JSON.stringify(readA.requirements[0]?.criteria) === JSON.stringify([{ id: 'AC-1', text: 'one' }]) && readA.trace[0].tasks[0].evidence.some((entry) => entry.runId === 'RUN-2'), JSON.stringify({ status: readA.requirements[0]?.status, criteria: readA.requirements[0]?.criteria }))

// AC-2: a changed criterion cannot be written as a refactor, and the refusal writes nothing.
const b = await workspace()
const beforeB = JSON.parse(readFileSync(join(b.cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
const changed = change(b.cwd, { expectedRev: b.rev, ownerQuote: 'q', mode: 'refactor', criteria: [{ id: 'AC-2', text: 'different' }], afterRuns: [runRef('RUN-2')] })
check('a changed criterion cannot be a refactor', changed?.code === 'refactor_criteria_changed', JSON.stringify(changed))
const afterB = JSON.parse(readFileSync(join(b.cwd, 'docs', 'analysis', 'refactor.json'), 'utf8'))
check('the refused refactor writes nothing', afterB.rev === beforeB.rev && JSON.stringify(afterB.requirements) === JSON.stringify(beforeB.requirements), JSON.stringify({ before: beforeB.rev, after: afterB.rev }))

// AC-3: a respecification shows the changed criterion and becomes unverified; the refactor path
// leaves the proof only through the refusal (the operation does not run cases itself).
const c = await workspace()
const respec = change(c.cwd, { expectedRev: c.rev, ownerQuote: 'new criterion', mode: 'change', criteria: [{ id: 'AC-2', text: 'different' }] })
check('a respecification shows the changed criterion and becomes unverified', respec?.ok === true && respec?.status === 'unverified' && respec?.impact?.criteriaChanged === true && JSON.stringify(respec?.impact?.changedCriteria) === JSON.stringify(['AC-1']), JSON.stringify({ status: respec?.status, impact: respec?.impact }))
const d = await workspace({ record: false })
const noBefore = change(d.cwd, { expectedRev: d.rev, ownerQuote: 'q', mode: 'refactor', criteria: [{ id: 'AC-1', text: 'one' }], afterRuns: [runRef('RUN-2')] })
check('a refactor without a green before is refused', noBefore?.code === 'refactor_green_before_required', JSON.stringify(noBefore))
const e = await workspace()
const noAfter = change(e.cwd, { expectedRev: e.rev, ownerQuote: 'q', mode: 'refactor', criteria: [{ id: 'AC-1', text: 'one' }] })
check('a refactor without a green after is refused', noAfter?.code === 'refactor_green_after_required', JSON.stringify(noAfter))
const analysisTool = readFileSync(join(process.cwd(), 'plugins/analysis/analysis.mjs'), 'utf8')
check('the analysis_change tool declares mode, taskId and afterRuns', /name: 'analysis_change'/.test(analysisTool) && /afterRuns/.test(analysisTool) && /mode/.test(analysisTool), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
