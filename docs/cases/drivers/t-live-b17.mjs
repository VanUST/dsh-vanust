// Independent B17 (requirement change as one atomic operation) driver.
// Drives the product through its own service: one change carries text, criteria, status and the
// owner quote together; a refusal writes nothing; the answer reports the affected tasks, cases,
// runs, disappeared criteria and the cases that stop being evidence. A criterion that vanished or
// changed takes its evidence away and returns the requirement to unverified.
// The implementer named the limit: the REQ mirror and the library cases are not updated by this
// operation - it only returns invalidatedCases; the case degradation is not performed. This driver
// checks exactly that promise and does not claim the library or the mirror was rewritten.
// Run: node docs/cases/drivers/t-live-b17.mjs
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const logger = { warn() {}, info() {} }
const service = () => createService({}, logger)
const requirement = () => ({
  id: 'FR1',
  kind: 'FR',
  text: 'The owner can see the configured budget and the gate refuses a silent pass.',
  acceptance: ['the budget is visible', 'a silent pass is refused'],
  capability: 'The owner can see the configured budget and rely on the gate refusing a silent pass.',
  status: 'unverified',
  criteria: [{ id: 'AC-1', text: 'the budget is visible' }, { id: 'AC-2', text: 'a silent pass is refused' }],
})
const cwd = mkdtempSync(join(tmpdir(), 'b17-driver-'))
mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
const made = await service().upsert(cwd, {
  initiative: 'b17-driver',
  patch: {
    title: 'B17 driver',
    requestedSolution: 'One requirement change with an impact report.',
    businessOutcome: { problem: 'a change spans calls', outcome: 'one change reports impact', successMetrics: ['one call'] },
    process: { current: [{ id: 'P-1', name: 'write', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'store', responsibility: 'write', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    invariants: [{ id: 'I-1', text: 'One change is one write.' }],
    requirements: [requirement()],
    trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'proven', tasks: [{ taskId: 'TASK-1', evidence: [{ caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1', 'AC-2'], exitCode: 0, finishedAt: '2026-12-03T10:00:00.000Z', build: { kind: 'tree', hash: 'deadbeef'.padEnd(64, '0') } }] }] }],
    sizing: { class: 'L1', reasons: ['one requirement'] },
    status: 'ready',
  },
})
check('the record is ready', made?.ok === true, JSON.stringify(made))

const change = (input) => {
  try {
    return service().change(cwd, { initiative: 'b17-driver', requirementId: 'FR1', ...input })
  } catch (error) {
    return { error: String(error?.message ?? error) }
  }
}

// AC-1: one call carries text, criteria, status and the owner quote; a refusal writes nothing.
const changed = change({
  expectedRev: made.rev,
  ownerQuote: 'replace the budget criterion with the spend criterion',
  text: 'The owner can see the configured spend and the gate refuses a silent pass.',
  criteria: [{ id: 'AC-1', text: 'the spend is visible' }, { id: 'AC-2', text: 'a silent pass is refused' }],
})
check('one change carries text, criteria and status', changed?.ok === true && changed?.status === 'unverified', JSON.stringify({ ok: changed?.ok, status: changed?.status, error: changed?.error }))
const readBack = service().read(cwd, { initiative: 'b17-driver' })
check('the record is readable after the change', readBack?.ok === true, JSON.stringify(readBack?.code ?? readBack?.message ?? readBack))
const afterChange = readBack?.record ?? { requirements: [] }
const changedReq = afterChange.requirements.find((entry) => entry.id === 'FR1')
check('the text, criteria and owner quote land in the same write', changedReq?.text === 'The owner can see the configured spend and the gate refuses a silent pass.' && JSON.stringify(changedReq?.criteria) === JSON.stringify([{ id: 'AC-1', text: 'the spend is visible' }, { id: 'AC-2', text: 'a silent pass is refused' }]) && changedReq?.source?.by === 'owner' && changedReq?.source?.quote === 'replace the budget criterion with the spend criterion', JSON.stringify({ text: changedReq?.text, criteria: changedReq?.criteria, source: changedReq?.source }))
const beforeRefusals = service().read(cwd, { initiative: 'b17-driver' }).record
const stale = change({ expectedRev: afterChange.rev + 1, ownerQuote: 'q', text: 'x' })
const noQuote = change({ expectedRev: afterChange.rev, ownerQuote: ' ', text: 'x' })
const proven = change({ expectedRev: afterChange.rev, ownerQuote: 'q', status: 'proven' })
check('a stale revision is refused', stale?.code === 'stale' || stale?.code === 'fingerprint_mismatch', JSON.stringify(stale))
check('an empty owner quote is refused', noQuote?.code === 'owner_quote_required', JSON.stringify(noQuote))
check('a proven status is refused', proven?.code === 'owner_status_forbidden', JSON.stringify(proven))
const afterRefusals = service().read(cwd, { initiative: 'b17-driver' }).record
check('a refusal writes nothing', afterRefusals?.rev === beforeRefusals?.rev && JSON.stringify(afterRefusals?.requirements) === JSON.stringify(beforeRefusals?.requirements), JSON.stringify({ before: beforeRefusals?.rev, after: afterRefusals?.rev }))

// AC-2: the operation returns the impact report.
const impact = changed?.impact ?? {}
check('the report names the requirement', Array.isArray(impact.requirementIds) && impact.requirementIds.includes('FR1'), JSON.stringify(impact.requirementIds))
check('the report names the affected task', JSON.stringify(impact.taskIds) === JSON.stringify(['TASK-1']), JSON.stringify(impact.taskIds))
check('the report names the case', Array.isArray(impact.caseIds) && impact.caseIds.includes('CASE-1'), JSON.stringify(impact.caseIds))
check('the report names the run', Array.isArray(impact.runIds) && impact.runIds.includes('RUN-1'), JSON.stringify(impact.runIds))
check('the report names the disappeared criterion', JSON.stringify(impact.changedCriteria) === JSON.stringify(['AC-1']), JSON.stringify(impact.changedCriteria))
check('the report names what becomes unverified', JSON.stringify(impact.willBecomeUnverified) === JSON.stringify(['FR1']), JSON.stringify(impact.willBecomeUnverified))

// AC-3: the case of a vanished criterion stops being evidence; the limit is named, not hidden.
check('the changed requirement is unverified', changedReq?.status === 'unverified', JSON.stringify(changedReq?.status))
const evidence = afterChange.trace?.[0]?.tasks?.[0]?.evidence
check('the case of the vanished criterion is no longer evidence', Array.isArray(evidence) && evidence.length === 0, JSON.stringify(evidence))
check('the case is named as invalidated', Array.isArray(impact.invalidatedCases) && impact.invalidatedCases.some((entry) => String(entry).startsWith('CASE-1')), JSON.stringify(impact.invalidatedCases))

const analysisTool = readFileSync(join(process.cwd(), 'plugins/analysis/analysis.mjs'), 'utf8')
check('the analysis_change tool declares the same fields', /name: 'analysis_change'/.test(analysisTool) && /ownerQuote/.test(analysisTool), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
