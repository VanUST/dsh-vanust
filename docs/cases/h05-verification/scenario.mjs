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
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../../../plugins/test-cases/test-cases.mjs'
import { acceptanceOf } from '../../../plugins/test-cases/lib/acceptance.mjs'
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
const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'backend' })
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
assert.equal(local, 'L0', 'a local single-file edit without contract risk stays L0')
assert.notEqual(local, 'L2', 'a local single-file edit is not the contract-risk class')
assert.equal(contract, 'L2', 'a declared contract/architecture change gets the stricter class')
assert.equal(contractPath, 'L2', 'a contract path gets the stricter class without a flag')
assert.notEqual(local, contract, 'local and contract edits get different verification classes')

// R-H12 AC-2: the implementer cannot prove their own work, and a local edit does not ask
// for a tester of a higher risk class. The gate is the product case_gate tool and acceptanceOf.
const independenceDriver = `import { readFileSync, writeFileSync } from 'node:fs'
const values = JSON.parse(readFileSync('independence-fixture.json', 'utf8'))
const ok = values.independent === 1
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: ok ? 1 : 0 }, coveredCriterionIds: ['AC-2'] }))
console.log(ok ? 'independence probe ok' : 'independence probe wrong')
process.exit(ok ? 0 : 1)
`
writeFileSync(join(cwd, 'independence-run.mjs'), independenceDriver)
writeFileSync(join(cwd, 'independence-fixture.json'), JSON.stringify({ independent: 1 }))
const wrongIndependence = mkdtempSync(join(tmpdir(), 'h05-wrong-independence-'))
writeFileSync(join(wrongIndependence, 'independence-run.mjs'), independenceDriver)
writeFileSync(join(wrongIndependence, 'independence-fixture.json'), JSON.stringify({ independent: 0 }))
writeFileSync(join(wrongIndependence, 'surface.txt'), 'wrong implementation\n')
execFileSync('git', ['init', '-q'], { cwd: wrongIndependence })
execFileSync('git', ['config', 'user.email', 'h05@example.invalid'], { cwd: wrongIndependence })
execFileSync('git', ['config', 'user.name', 'H05'], { cwd: wrongIndependence })
execFileSync('git', ['add', '.'], { cwd: wrongIndependence })
execFileSync('git', ['commit', '-qm', 'wrong independence implementation'], { cwd: wrongIndependence })
const independenceBase = {
  ...baseCase,
  kind: 'regression',
  reqId: 'R-H12',
  requirement: 'The implementer cannot author or measure their own acceptance case; a local edit without contract risk stays L0',
  expected: 'case_gate/acceptanceOf refuses SELF_AUTHORED/SELF_RUN for the implementer and accepts an independent tester with implementerPreset backend',
  testPath: 'independence-run.mjs',
  runCommand: 'node independence-run.mjs',
  steps: ['run the independence probe'],
  checks: [{ metric: 'ok', op: '==', threshold: 1 }],
  title: 'Independence probe',
}
const recordIndependence = async (authorPreset, title, linkedTaskId) => {
  const created = await tools.case_record.execute({ ...independenceBase, title, linkedTaskId, authorRole: authorPreset }, exec(authorPreset))
  assert.equal(created.ok, true, 'independence case recorded: ' + JSON.stringify(created))
  return created.case
}
const measureIndependence = async (id, runnerPreset) => {
  const before = await tools.case_get.execute({ id }, exec(runnerPreset))
  const red = await tools.case_run.execute({ id, expectedRevision: before.case.revision, mode: 'red', redSource: 'wrong-product', cwd: wrongIndependence }, exec(runnerPreset))
  assert.equal(red.ok, true, 'independence wrong-product red recorded: ' + JSON.stringify(red))
  const mid = await tools.case_get.execute({ id }, exec(runnerPreset))
  const green = await tools.case_run.execute({ id, expectedRevision: mid.case.revision }, exec(runnerPreset))
  assert.equal(green.ok, true, 'independence green run recorded: ' + JSON.stringify(green))
  assert.equal(green.verdict.passed, true, 'independence green run passes')
  return green
}
const selfAuthored = await recordIndependence('backend', 'Independence: implementer authored', 'task-h05-self-authored')
await measureIndependence(selfAuthored.id, 'tester')
const selfRun = await recordIndependence('tester', 'Independence: implementer measured', 'task-h05-self-run')
await measureIndependence(selfRun.id, 'backend')
const selfBoth = await recordIndependence('backend', 'Independence: implementer authored and measured', 'task-h05-self-both')
await measureIndependence(selfBoth.id, 'backend')
const independent = await recordIndependence('tester', 'Independence: independent tester', 'task-h05-independent')
await measureIndependence(independent.id, 'tester')
const reasonsOf = (gate, caseId) => gate.blockers.find((entry) => entry.id === caseId)?.reasons ?? []
const gateSelfAuthored = await tools.case_gate.execute({ taskId: 'task-h05-self-authored' }, exec('orchestrator'))
assert.equal(gateSelfAuthored.ok, false, 'case_gate refuses a case authored by the implementer')
assert.ok(reasonsOf(gateSelfAuthored, selfAuthored.id).includes('SELF_AUTHORED'), 'case_gate names SELF_AUTHORED: ' + JSON.stringify(gateSelfAuthored.blockers))
assert.ok(!reasonsOf(gateSelfAuthored, selfAuthored.id).includes('SELF_RUN'), 'case_gate does not call an independent run SELF_RUN')
const gateSelfRun = await tools.case_gate.execute({ taskId: 'task-h05-self-run' }, exec('orchestrator'))
assert.equal(gateSelfRun.ok, false, 'case_gate refuses a case measured by the implementer')
assert.ok(reasonsOf(gateSelfRun, selfRun.id).includes('SELF_RUN'), 'case_gate names SELF_RUN: ' + JSON.stringify(gateSelfRun.blockers))
assert.ok(!reasonsOf(gateSelfRun, selfRun.id).includes('SELF_AUTHORED'), 'case_gate does not call an independent author SELF_AUTHORED')
const gateSelfBoth = await tools.case_gate.execute({ taskId: 'task-h05-self-both' }, exec('orchestrator'))
assert.equal(gateSelfBoth.ok, false, 'case_gate refuses a case written and measured by the implementer')
assert.ok(reasonsOf(gateSelfBoth, selfBoth.id).includes('SELF_AUTHORED') && reasonsOf(gateSelfBoth, selfBoth.id).includes('SELF_RUN'), 'case_gate names both SELF_AUTHORED and SELF_RUN: ' + JSON.stringify(gateSelfBoth.blockers))
const gateIndependent = await tools.case_gate.execute({ taskId: 'task-h05-independent' }, exec('orchestrator'))
assert.equal(gateIndependent.ok, true, 'case_gate accepts an independent tester for implementerPreset backend: ' + JSON.stringify(gateIndependent.blockers))
assert.equal(reasonsOf(gateIndependent, independent.id).some((reason) => reason === 'SELF_AUTHORED' || reason === 'SELF_RUN'), false, 'an independent tester has no SELF_AUTHORED/SELF_RUN refusal')
const directSelf = acceptanceOf(JSON.parse(readFileSync(join(dir, selfBoth.id + '.json'), 'utf8')), { workspace: cwd, dir, implementerPreset: 'backend' })
assert.equal(directSelf.blocked, true, 'acceptanceOf blocks the implementer own case')
assert.ok(directSelf.reasons.includes('SELF_AUTHORED') && directSelf.reasons.includes('SELF_RUN'), 'acceptanceOf names SELF_AUTHORED and SELF_RUN: ' + JSON.stringify(directSelf.reasons))
const directIndependent = acceptanceOf(JSON.parse(readFileSync(join(dir, independent.id + '.json'), 'utf8')), { workspace: cwd, dir, implementerPreset: 'backend' })
assert.equal(directIndependent.blocked, false, 'acceptanceOf accepts an independent tester: ' + JSON.stringify(directIndependent.reasons))
assert.equal(directIndependent.reasons.some((reason) => reason === 'SELF_AUTHORED' || reason === 'SELF_RUN'), false, 'acceptanceOf has no SELF_AUTHORED/SELF_RUN for an independent tester')

console.log(JSON.stringify({ ok: true, check: 'h05-scenario', cwd, id, finalOnly: finalOnly.code, noChecks: noChecks.code, wrongMiddle: wrongMiddle.verdict.passed, middleCheck: middleCheck.pass, finalCheck: finalCheck.pass, rightMiddle: rightMiddle.verdict.passed, risk: { local, contract, contractPath }, independence: { selfAuthored: selfAuthored.id, selfRun: selfRun.id, selfBoth: selfBoth.id, independent: independent.id, selfAuthoredReasons: reasonsOf(gateSelfAuthored, selfAuthored.id), selfRunReasons: reasonsOf(gateSelfRun, selfRun.id), selfBothReasons: reasonsOf(gateSelfBoth, selfBoth.id), independentReasons: reasonsOf(gateIndependent, independent.id), gateIndependent: gateIndependent.ok, acceptanceOfSelfReasons: directSelf.reasons, acceptanceOfIndependentReasons: directIndependent.reasons } }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-2', 'AC-1'] }))
