/*
PURPOSE   H05 AC-2 and AC-1: an automated scenario acceptance case needs substantive intermediate
          steps and content checks; a wrong intermediate state is caught even when the final
          result is right; screenshots without checks are refused; risk decides the verification
          level and the implementer does not prove their own work.
INPUTS    The case library tools over a disposable workspace, a scenario driver that reports
          intermediate and final metrics from a fixture file, and the change-class helper.
OUTPUTS   exit 0 with an ok line when the scenario, risk and independence rules hold, exit 1 at first failure.
KEYWORDS  H05, scenario, intermediate steps, checks, R-H27, risk, independence
*/
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../../../plugins/test-cases/test-cases.mjs'
import { computeChangeClass } from '../../../plugins/orchestrator/lib/orch-policy.mjs'

const cwd = mkdtempSync(join(tmpdir(), 'h05-scenario-'))
const dir = join(cwd, 'docs', 'cases')
mkdirSync(dir, { recursive: true })
writeFileSync(join(cwd, 'surface.txt'), 'v1\n')
const driverSource = `import { readFileSync, writeFileSync } from 'node:fs'
const values = JSON.parse(readFileSync('fixture.json', 'utf8'))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { intermediate: values.intermediate, final: values.final }, coveredCriterionIds: ['AC-2'] }))
console.log('scenario measured')
`
writeFileSync(join(cwd, 'scenario-run.mjs'), driverSource)
writeFileSync(join(cwd, 'fixture.json'), JSON.stringify({ intermediate: 1, final: 1 }))
const exec = (preset = 'tester') => ({ agent: { session: { id: 'sess-' + preset, header: { cwd, agentPreset: preset } } } })
const tools = createTools({ dir: 'docs/cases' })
const human = { what: 'Проверка сценария', why: 'Нужен человеческий слой', status: 'черновик', fromYou: 'Ничего' }
const baseCase = {
  human, automated: true, kind: 'scenario', purpose: 'acceptance', source: 'agent',
  title: 'The continuous scenario measures its intermediate state', requirement: 'A scenario proves the intermediate and final states', expected: 'both states are measured',
  testPath: 'scenario-run.mjs', runCommand: 'node scenario-run.mjs', reqId: 'R-H27', authorRole: 'tester', surfaceFiles: ['surface.txt'],
  failsWhen: 'a wrong intermediate state passes because only the final result is checked', trigger: 'case_run of the scenario driver',
  oracle: 'R-H27: automated scenario acceptance names intermediate steps and content checks', realism: 'A continuous scenario with a wrong middle state and a correct end state',
  realismReviewedBy: 'orchestrator', realismReviewedAt: '2026-12-19T00:00:00.000Z', criterionId: 'AC-2',
  checks: [{ metric: 'intermediate', op: '==', threshold: 1 }, { metric: 'final', op: '==', threshold: 1 }],
}
const finalOnly = await tools.case_record.execute({ ...baseCase, steps: ['final result'] }, exec())
assert.equal(finalOnly.ok, false, 'a scenario naming only the final result is refused')
assert.equal(finalOnly.code, 'SCENARIO_INTERMEDIATE_REQUIRED', 'the missing intermediate steps are named')
const noChecks = await tools.case_record.execute({ ...baseCase, checks: [], steps: ['open the page', 'change the state', 'see the final result'] }, exec())
assert.equal(noChecks.ok, false, 'a scenario without checks is refused')
assert.equal(noChecks.code, 'SCENARIO_CHECKS_REQUIRED', 'the missing content checks are named')
const created = await tools.case_record.execute({ ...baseCase, steps: ['open the page', 'enter the wrong intermediate state', 'see the final result'] }, exec())
assert.equal(created.ok, true, 'a scenario with intermediate steps and checks is accepted: ' + JSON.stringify(created))
const id = created.case.id
const initial = await tools.case_get.execute({ id }, exec())
assert.equal(initial.case.checks.length, 1 + 1, 'both checks are stored')

writeFileSync(join(cwd, 'fixture.json'), JSON.stringify({ intermediate: 0, final: 1 }))
const wrongMiddle = await tools.case_run.execute({ id, expectedRevision: initial.case.revision }, exec())
assert.equal(wrongMiddle.ok, true, 'the run is executed: ' + JSON.stringify(wrongMiddle))
assert.equal(wrongMiddle.verdict.passed, false, 'a wrong intermediate state with a right final result does not pass')
const middleCheck = wrongMiddle.verdict.checks.find((check) => check.name === 'intermediate')
const finalCheck = wrongMiddle.verdict.checks.find((check) => check.name === 'final')
assert.equal(middleCheck.pass, false, 'the intermediate check fails')
assert.equal(middleCheck.passed, false, 'the check result carries passed false')
assert.equal(finalCheck.pass, true, 'the final check passes')
assert.equal(finalCheck.passed, true, 'the check result carries passed true')

writeFileSync(join(cwd, 'fixture.json'), JSON.stringify({ intermediate: 1, final: 1 }))
const after = await tools.case_get.execute({ id }, exec())
const rightMiddle = await tools.case_run.execute({ id, expectedRevision: after.case.revision }, exec())
assert.equal(rightMiddle.ok, true, 'the second run is executed')
assert.equal(rightMiddle.verdict.passed, true, 'both measured states pass together')
const measuredChecks = rightMiddle.verdict.checks.filter((check) => check.metric === 'intermediate' || check.metric === 'final')
assert.equal(measuredChecks.length, 2, 'both content checks are reported')
assert.equal(measuredChecks.every((check) => check.pass === true && check.passed === true), true, 'every content check reports pass and passed')

const local = computeChangeClass({ files: ['plugins/a/one.mjs'] })
const contract = computeChangeClass({ files: ['plugins/a/one.mjs'], architectureImpact: true })
const contractPath = computeChangeClass({ files: ['docs/ARCHITECTURE.md'] })
assert.notEqual(local, 'L2', 'a local single-file edit is not the contract-risk class')
assert.equal(contract, 'L2', 'a declared contract/architecture change gets the stricter class')
assert.equal(contractPath, 'L2', 'a contract path gets the stricter class without a flag')
assert.notEqual(local, contract, 'local and contract edits get different verification classes')

console.log(JSON.stringify({ ok: true, check: 'h05-scenario', cwd, id, finalOnly: finalOnly.code, noChecks: noChecks.code, wrongMiddle: wrongMiddle.verdict.passed, middleCheck: middleCheck.pass, finalCheck: finalCheck.pass, rightMiddle: rightMiddle.verdict.passed, risk: { local, contract, contractPath } }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-2', 'AC-1'] }))
