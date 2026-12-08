// Acceptance driver for R-5 in ONE run: one source for plan, evidence and documents — the coverage
// matrix credits exactly the named criteria and a shared AC-n links no foreign requirement, a late
// measured refusal is readable and distinguishable from a control refusal and from a run that never
// happened, and the document registry is green while still catching a missing dependency.
//
// Oracle: docs/analysis/harness-review.json R-5 / R5-AC-1..3 and HARNESS-REVIEW.md §5
// ("общий кейс покрывает ровно названные критерии... одинаковый AC-1 не связывает чужие
// требования"; "поздний измеренный отказ... отличать от контрольного отказа и от сбоя до запуска";
// "проверка документации не сообщает прежнюю ошибку и по-прежнему замечает... пропавшую зависимость").
// Public surface: coverageProjection, the analysis tools plus recordEvidence (the function
// task_close calls), and scripts/check-documentation.mjs --registry-only.
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { HUMAN, mountAnalysis, recordSections, tempWorkspace, write, writeCaseFixture } from './accept-harness.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
let coverage = null
let analysisModule = null
for (const [name, path] of [['coverage', 'plugins/project-state/lib/coverage.mjs'], ['analysis', 'plugins/analysis/analysis.mjs']]) {
  try {
    const loaded = await import(pathToFileURL(join(ROOT, path)).href)
    if (name === 'coverage') coverage = loaded
    else analysisModule = loaded
  } catch {
    // the named checks below fail instead of the whole driver crashing
  }
}

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const criterion = (id, text = `criterion ${id}`) => ({ id, text })

// R5-AC-1: exactly the named criteria; the shared AC-1 links no foreign requirement; a
// requirement no case touches stays visible.
let matrix = null
try {
  matrix = coverage === null ? null : coverage.coverageProjection({
    complete: true,
    inputs: { analysis: 'analysis', cases: 'cases', mirrors: '' },
    analysis: [
      { id: 'I-1', requirements: [{ id: 'R-1', criteria: [criterion('AC-1'), criterion('AC-2'), criterion('AC-3')] }], decisions: [{ id: 'D-1', decision: 'kept', rationale: 'owner', requirementIds: ['R-1'] }] },
      { id: 'I-2', requirements: [{ id: 'R-2', criteria: [criterion('X-1'), criterion('X-2')] }], decisions: [] },
      { id: 'I-3', requirements: [{ id: 'R-3', criteria: [criterion('AC-1'), criterion('X-9')] }, { id: 'R-4', acceptance: ['единственный критерий R-4'] }], decisions: [] },
    ],
    cases: [{ id: 'shared-case', status: 'verified', analysisRef: { initiative: 'I-1', requirementId: 'R-1' }, coveredCriterionIds: ['AC-1', 'AC-2', 'X-1', 'X-2', 'X-9'] }],
    mirrors: [],
  }, { generatedAt: '2026-12-06T00:00:00.000Z' })
} catch (error) {
  matrix = null
}
const rows = matrix?.rows ?? []
const row = (initiative, requirementId, caseId = '') => rows.find((entry) => entry.initiative === initiative && entry.requirementId === requirementId && (entry.case ?? '') === caseId)
const own = row('I-1', 'R-1', 'shared-case')
const shared = row('I-3', 'R-3', 'shared-case')
const uncovered = row('I-3', 'R-4', '')
check('R5-AC-1 own case credits exactly the named criteria', Array.isArray(own?.criteria) && own.criteria.find((entry) => entry.id === 'AC-3')?.covered === false && own.criteria.find((entry) => entry.id === 'AC-2')?.covered === true, JSON.stringify(own?.criteria ?? null))
check('R5-AC-1 shared AC-1 does not cover the foreign requirement', Array.isArray(shared?.criteria) && shared.criteria.find((entry) => entry.id === 'AC-1')?.covered === false, JSON.stringify(shared?.criteria ?? null))
check('R5-AC-1 requirement without a case stays visible', uncovered?.state === 'uncovered' && uncovered?.reason === 'no active case' && (uncovered?.criteria ?? []).every((entry) => entry.covered === false), JSON.stringify(uncovered ?? null))

// R5-AC-2: a green-mode failure measured on this build is a late refusal; a red-mode run is the
// control; a run with no artifact never started. Only the late refusal becomes evidence and the
// record stays readable afterwards.
const cwd = tempWorkspace('r5')
const mounted = analysisModule === null ? null : mountAnalysis(analysisModule, { cwd })
const exec = { agent: mounted?.agent ?? undefined }
const call = async (tool, args) => {
  const definition = mounted?.tools.get(tool)
  if (definition === undefined) return { ok: false, code: 'tool_missing' }
  try { return await definition.execute(args, exec) } catch (error) { return { ok: false, code: 'threw', message: error instanceof Error ? error.message : String(error) } }
}
const created = await call('analysis_upsert', {
  initiative: 'r5', expectedRev: 0, human: HUMAN,
  patch: {
    title: 'Один источник', ...recordSections(), decisions: [], status: 'ready',
    requirements: [{ id: 'R-1', kind: 'FR', text: 'Поздний отказ читается', acceptance: ['поздний отказ отличим'], criteria: [{ id: 'AC-9', text: 'поздний отказ' }], capability: 'Владелец видит поздний отказ отдельно от контрольного.', status: 'planned' }],
    trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [{ taskId: 'TASK-9', evidence: [] }] }],
  },
})
check('R5-AC-2 analysis record is ready for the late run', created.ok === true, JSON.stringify(created).slice(0, 600))
writeCaseFixture(cwd, { caseId: 'late-case', runId: 'late-1', taskId: 'TASK-9', criterionId: 'AC-9', authorPreset: 'tester', runPreset: 'tester', exitCode: 1, passed: false, mode: 'green' })
writeCaseFixture(cwd, { caseId: 'control-case', runId: 'control-1', taskId: 'TASK-9', criterionId: 'AC-9', authorPreset: 'tester', runPreset: 'tester', exitCode: 1, passed: false, mode: 'red' })
writeCaseFixture(cwd, { caseId: 'noart-case', runId: 'noart-1', taskId: 'TASK-9', criterionId: 'AC-9', authorPreset: 'tester', runPreset: 'tester', exitCode: 0, passed: true, writeArtifact: false })
const late = mounted?.service?.recordEvidence?.(cwd, { taskId: 'TASK-9', runs: [
  { caseId: 'late-case', runId: 'late-1' }, { caseId: 'control-case', runId: 'control-1' }, { caseId: 'noart-case', runId: 'noart-1' },
] })
check('R5-AC-2 only the late green refusal is written', late?.ok === true && late?.written === 1 && late?.violated?.length === 1 && late?.entries?.length === 1 && late.entries[0]?.caseId === 'late-case', JSON.stringify(late).slice(0, 700))
const read = await call('analysis_read', { initiative: 'r5' })
const requirement = read.record?.requirements?.find((entry) => entry.id === 'R-1')
check('R5-AC-2 record stays readable and the requirement reads violated', read.ok === true && requirement?.status === 'violated', JSON.stringify({ read: read.ok === true ? 'ok' : read, status: requirement?.status }).slice(0, 500))

// R5-AC-3: the registry is green and still catches a dependency that really disappeared.
const run = (args) => {
  const child = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 120000 })
  return { status: child.status, output: `${child.stdout ?? ''}\n${child.stderr ?? ''}`.trim() }
}
const live = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only'])
check('R5-AC-3 live registry check is green', live.status === 0 && /documentation ok/.test(live.output), live.output.slice(0, 500))
const fixture = tempWorkspace('r5-docs')
// The fixture files are written now, so their mtime is today. The registry review date must be
// the same day: an older review would make A stale because its dependency changed after the
// review, and "missing dependency" would then fail for the wrong reason (document_stale), not
// because B disappeared. This keeps the rule intact and only aligns the fixture's dates.
const REVIEWED = new Date().toISOString().slice(0, 10)
write(fixture, 'docs/INDEX.md', `# Реестр живых документов

| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |
|---|---|---|---|---|---|---|
| docs/A.md | справочник | orchestrator | документ A | 2027-03-01 | ${REVIEWED} | docs/B.md |
| docs/B.md | справочник | orchestrator | документ B | 2027-03-01 | ${REVIEWED} | |
`)
write(fixture, 'docs/A.md', '# A\n\nДата проверки: ' + REVIEWED + '\n')
write(fixture, 'docs/B.md', '# B\n\nДата проверки: ' + REVIEWED + '\n')
const before = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only', '--root', fixture])
rmSync(join(fixture, 'docs/B.md'), { force: true })
const after = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only', '--root', fixture])
check('R5-AC-3 missing dependency is still red', before.status === 0 && after.status === 1 && /document_link_broken/.test(after.output) && /docs\/B\.md/.test(after.output), after.output.slice(0, 600))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R5-AC-1', 'R5-AC-2', 'R5-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
