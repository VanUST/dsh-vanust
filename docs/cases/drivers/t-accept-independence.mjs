// Acceptance driver: a requirement becomes proven only through the exact independent measured run,
// a self-check or a status written by hand does not, the trace carries the runId that proved it,
// the earlier proof survives a refused later write, and a late measured failure is a different
// fact from a control refusal and from a run that never happened.
//
// Oracle: docs/analysis/harness-review.json R-2 / R2-AC-1..4 and R-5 / R5-AC-2; HARNESS-REVIEW.md
// §2 ("на пути с самопроверкой либо без происхождения требование не подтверждается... при
// действующем независимом кейсе с контрольным отказом на неверном продукте и успешным прогоном
// требование подтверждается; в трассировке виден именно этот прогон") and §5 ("поздний измеренный
// отказ на проверяемой сборке отличать от контрольного отказа и от сбоя до запуска").
// Public surface: analysis_upsert / analysis_read and the analysis service's recordEvidence, the
// function task_close calls; the provenance verdict is the real case-library rule runVerdictOf.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { HUMAN, mountAnalysis, recordSections, sha256, tempWorkspace, write, writeCaseFixture } from './accept-harness.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const analysisModule = await import(pathToFileURL(join(ROOT, 'plugins/analysis/analysis.mjs')).href)
let acceptance = null
try {
  acceptance = await import(pathToFileURL(join(ROOT, 'plugins/test-cases/lib/acceptance.mjs')).href)
} catch {
  acceptance = null
}

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const cwd = tempWorkspace('independence')

const cases = acceptance === null ? undefined : {
  runVerdict: (workspace, query) => acceptance.runVerdictOf(workspace, { ...query, implementerPreset: 'backend' }),
}
const { tools, agent, service } = mountAnalysis(analysisModule, { cwd, cases })
const exec = { agent }
const call = async (tool, args) => {
  const definition = tools.get(tool)
  if (definition === undefined) return { ok: false, code: 'tool_missing', message: `the composition has no ${tool} tool` }
  try {
    return await definition.execute(args, exec)
  } catch (error) {
    return { ok: false, code: 'threw', message: error instanceof Error ? error.message : String(error) }
  }
}

const ownerDoc = '# Решение владельца\n\n## Подтверждение\n\nВладелец подтвердил эти критерии.\n'
write(cwd, 'docs/owner-decision.md', ownerDoc)
const source = {
  kind: 'document', by: 'owner', quote: 'Владелец подтвердил эти критерии.',
  message: { sessionId: 'session-owner', messageId: 'message-3' },
  document: { path: 'docs/owner-decision.md', sha256: sha256(ownerDoc), section: '## Подтверждение' },
}
const requirement = (id, extra = {}) => ({
  id, kind: 'FR', text: `Требование ${id}`, acceptance: ['измеренный прогон подтверждает'],
  criteria: [{ id: id === 'R-4' ? 'AC-9' : 'AC-1', text: `Критерий ${id}` }],
  capability: 'Владелец видит требование подтверждённым только измеренным прогоном.',
  status: 'planned', ...extra,
})
const trace = (id, taskId) => ({ requirementId: id, processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [{ taskId, evidence: [] }] })

const created = await call('analysis_upsert', {
  initiative: 'independence', expectedRev: 0, human: HUMAN,
  patch: {
    title: 'Независимое подтверждение', ...recordSections(), decisions: [], status: 'ready',
    requirements: [requirement('R-1'), requirement('R-2'), requirement('R-4')],
    trace: [trace('R-1', 'TASK-1'), trace('R-2', 'TASK-2'), trace('R-4', 'TASK-4')],
  },
})
check('record-created-with-traced-tasks', created.ok === true, JSON.stringify(created).slice(0, 700))

// The two provenance facts: the implementer of the product is `backend`; a self case and a
// tester case both point at TASK-1 with the same criterion.
writeCaseFixture(cwd, { caseId: 'self-case', runId: 'self-1', taskId: 'TASK-1', criterionId: 'AC-1', authorPreset: 'backend', runPreset: 'backend', sessionId: 'session-backend' })
writeCaseFixture(cwd, { caseId: 'ind-case', runId: 'ind-1', taskId: 'TASK-1', criterionId: 'AC-1', authorPreset: 'tester', runPreset: 'tester', sessionId: 'session-tester' })

const readRequirement = async (id) => {
  const read = await call('analysis_read', { initiative: 'independence' })
  return { read, requirement: read.record?.requirements?.find((entry) => entry.id === id), record: read.record }
}
/** The whole requirement list with one status changed: the tool replaces arrays, it does not merge. */
const withStatus = (requirements, id, status) => requirements.map((entry) => (entry.id === id ? { ...entry, status } : entry))
/** The same list, with the owner's basis attached to the requirement the run proves. */
const proving = (requirements, id) => requirements.map((entry) => (entry.id === id
  ? { ...entry, status: 'proven', source: { ...source, specHash: sha256(JSON.stringify({ text: entry.text, criteria: entry.criteria.map((criterion) => ({ id: criterion.id, text: criterion.text })) })) } }
  : entry))

// R2-AC-2: the author/runner is the implementer of the product; the run names no independent measure.
const before = (await readRequirement('R-1')).record ?? { rev: 0, requirements: [] }
const selfProof = await call('analysis_upsert', {
  initiative: 'independence', expectedRev: before.rev, human: HUMAN,
  proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'self-case', runId: 'self-1' }],
  patch: { requirements: proving(before.requirements, 'R-1') },
})
check('self-check-does-not-prove', selfProof.ok === false && selfProof.code === 'independent_evidence_required', JSON.stringify(selfProof).slice(0, 600))
const afterSelf = await readRequirement('R-1')
check('self-check-wrote-no-evidence', afterSelf.requirement?.status === 'planned' && (afterSelf.record?.trace?.[0]?.tasks?.[0]?.evidence?.length ?? 0) === 0, JSON.stringify({ status: afterSelf.requirement?.status, evidence: afterSelf.record?.trace?.[0]?.tasks?.[0]?.evidence }))

// R2-AC-1: the tester's measured run proves it, and the trace names that run.
const beforeProof = afterSelf.record ?? { rev: 0, requirements: [] }
const independentProof = await call('analysis_upsert', {
  initiative: 'independence', expectedRev: beforeProof.rev, human: HUMAN,
  proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'ind-case', runId: 'ind-1' }],
  patch: { requirements: proving(beforeProof.requirements, 'R-1') },
})
check('independent-run-proves', independentProof.ok === true, JSON.stringify(independentProof).slice(0, 700))
const afterIndependent = await readRequirement('R-1')
const evidence = afterIndependent.record?.trace?.[0]?.tasks?.[0]?.evidence ?? []
check('trace-names-the-exact-run', afterIndependent.requirement?.status === 'proven' && evidence.length === 1 && evidence[0]?.runId === 'ind-1' && evidence[0]?.caseId === 'ind-case', JSON.stringify(evidence))
const revisionAfterProof = afterIndependent.record?.rev

// R2-AC-3: a direct status write without a run is refused and writes nothing.
const direct = await call('analysis_upsert', {
  initiative: 'independence', expectedRev: revisionAfterProof, human: HUMAN,
  patch: { requirements: withStatus(afterIndependent.record?.requirements ?? [], 'R-2', 'proven') },
})
check('direct-status-change-is-refused', direct.ok === false && direct.code === 'independent_evidence_required', JSON.stringify(direct).slice(0, 600))
const afterDirect = await readRequirement('R-2')
check('direct-status-change-wrote-nothing', afterDirect.record?.rev === revisionAfterProof && afterDirect.requirement?.status === 'planned', JSON.stringify({ rev: afterDirect.record?.rev, status: afterDirect.requirement?.status }))
// R2-AC-4: the proof written before the refused write is still there, unchanged.
check('earlier-proof-survives', afterDirect.record?.requirements?.find((entry) => entry.id === 'R-1')?.status === 'proven' && (afterDirect.record?.trace?.[0]?.tasks?.[0]?.evidence ?? []).some((entry) => entry.runId === 'ind-1'), JSON.stringify(afterDirect.record?.trace?.[0]?.tasks?.[0]?.evidence))

// R5-AC-2: a green-mode failure measured on this build is a late refusal; a red-mode run is the
// control; a case whose run left no artifact failed before the command ever ran.
writeCaseFixture(cwd, { caseId: 'late-case', runId: 'late-1', taskId: 'TASK-4', criterionId: 'AC-9', exitCode: 1, passed: false, mode: 'green' })
writeCaseFixture(cwd, { caseId: 'control-case', runId: 'control-1', taskId: 'TASK-4', criterionId: 'AC-9', authorPreset: 'tester', runPreset: 'tester', exitCode: 1, passed: false, mode: 'red' })
writeCaseFixture(cwd, { caseId: 'noart-case', runId: 'noart-1', taskId: 'TASK-4', criterionId: 'AC-9', exitCode: 0, passed: true, writeArtifact: false })
const late = service?.recordEvidence?.(cwd, { taskId: 'TASK-4', runs: [
  { caseId: 'late-case', runId: 'late-1' },
  { caseId: 'control-case', runId: 'control-1' },
  { caseId: 'noart-case', runId: 'noart-1' },
] })
check('recordEvidence-distinguishes-the-three-refusals', late?.ok === true && late?.violated?.length === 1 && late?.written === 1, JSON.stringify(late).slice(0, 800))
const afterLate = await readRequirement('R-4')
check('late-failure-becomes-violated', afterLate.requirement?.status === 'violated', JSON.stringify({ status: afterLate.requirement?.status, late, read: afterLate.read }).slice(0, 900))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R2-AC-1', 'R2-AC-2', 'R2-AC-3', 'R2-AC-4', 'R5-AC-2'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, cwd, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
