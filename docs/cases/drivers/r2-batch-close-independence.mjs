// Acceptance proof: R-2 close independence through the PUBLIC doors. Two review tasks with
// different requirements and different accepted runs; one fixture per scenario; the real
// taskboard and analysis plugins, the real case-library verdict, a temporary workspace.
//
// Oracle: docs/ARCHITECTURE.md CT-INDEPENDENCE and REQ R-2: the batch close takes each task's
// own runs from results[].runs; the analysis precheck reads only the common resultRuns /
// result.runs (analysis.mjs:626-628); a neighbouring task's run proves nothing; the direct
// proofRuns door admits only a run of the traced task whose case names a current criterion.
// The case is RED on the current build when the batch per-task path is refused by the precheck
// that never sees results[].runs.
//
// Public surface: task_close (single and batch with results[].runs), analysis_upsert proofRuns,
// and the analysis precheck (tools.guard on task_close).
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const KIT = join(import.meta.dirname, '..', '..', '..')
const { createService: createAnalysis, requirementBasisHash } = await import(pathToFileURL(join(KIT, 'plugins/analysis/store.mjs')).href)
const { apply: applyTaskboard } = await import(pathToFileURL(join(KIT, 'plugins/taskboard/taskboard.mjs')).href)
const { createStore } = await import(pathToFileURL(join(KIT, 'plugins/taskboard/lib/store.mjs')).href)
const { apply: applyAnalysis } = await import(pathToFileURL(join(KIT, 'plugins/analysis/analysis.mjs')).href)
const { runVerdictOf } = await import(pathToFileURL(join(KIT, 'plugins/test-cases/lib/acceptance.mjs')).href)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const build = {
  taskboard: sha(readFileSync(join(KIT, 'plugins/taskboard/taskboard.mjs'))),
  analysis: sha(readFileSync(join(KIT, 'plugins/analysis/analysis.mjs'))),
  store: sha(readFileSync(join(KIT, 'plugins/analysis/store.mjs'))),
}
const results = []
const notes = []
const check = (name, pass, detail = '') => {
  results.push({ name, passed: pass === true, detail: String(detail).slice(0, 900) })
  console.log(`${pass === true ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' :: ' + String(detail).slice(0, 500)}`)
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const summarize = () => {
  const failed = results.filter((entry) => entry.passed !== true)
  const summary = {
    metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: notes.join(' | '),
    build,
    results: results.map(({ name, passed, detail }) => ({ name, pass: passed, detail })),
  }
  console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), build, results }, null, 2))
  if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
    mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
  }
  return failed.length === 0 ? 0 : 1
}
if (control !== '') { check(`negative-control:${control}`, false, 'asked to break its own assertion'); process.exit(summarize()) }

// ---------- one disposable workspace: record, two cases, board with task-A/task-B (+ task-C) ----------
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'r2-batch-'))
  const svc = createAnalysis({ dir: 'docs/analysis' })
  mkdirSync(join(dir, 'docs'), { recursive: true })
  const brief = '## R2\n\nБатч-закрытие проверяется.\n'
  writeFileSync(join(dir, 'docs/OWNER-BRIEF.md'), brief)
  const doc = { path: 'docs/OWNER-BRIEF.md', sha256: sha(brief), section: '## R2' }
  const mkReq = (id, text, crit) => {
    const criteria = [{ id: crit, text: 'Критерий ' + crit }]
    return { id, kind: 'FR', text, acceptance: ['Принять'], status: 'unverified', capability: 'Владелец закрывает', tier: 'must',
      source: { by: 'owner', quote: 'q', kind: 'document', specHash: requirementBasisHash({ text, criteria }), document: doc }, criteria }
  }
  const trace = (rid, tid) => ({ requirementId: rid, processId: 'P-1', componentId: 'C-1', contractIds: [], dataIds: [], status: 'planned', tasks: [{ taskId: tid, role: 'BACKEND', at: new Date().toISOString(), evidence: [] }] })
  const made = svc.upsert(dir, { initiative: 'r2-proof', human: { what: 'Проверка', why: 'Проверка', status: 'в работе', fromYou: 'q' }, patch: {
    title: 'R-2 batch close', status: 'ready', requestedSolution: 'x', businessOutcome: { problem: 'Проблема', outcome: 'Результат' },
    process: { current: [], target: [{ id: 'P-1', name: 'Процесс', actors: ['владелец'], steps: ['шаг'] }] },
    requirements: [mkReq('R-A', 'Требование A', 'A-AC-1'), mkReq('R-B', 'Требование B', 'B-AC-1')],
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'Компонент', responsibility: 'делает', owner: 'plugins/analysis/', owns: [], dependsOn: [] }] },
    data: [], contracts: [], invariants: [], decisions: [], openQuestions: [], sizing: { class: 'L1' },
    trace: [trace('R-A', 'task-A'), trace('R-B', 'task-B'), trace('R-B', 'task-C')],
  } })
  if (made.ok !== true) throw new Error('record fixture refused: ' + made.code + ' ' + made.message)
  writeFileSync(join(dir, 'product.txt'), 'product v1\n')
  for (const [caseId, taskId, criterion, runId] of [['case-a', 'task-A', 'A-AC-1', 'run-A'], ['case-b', 'task-B', 'B-AC-1', 'run-B']]) {
    const testFile = 'case-test-' + caseId + '.mjs'
    writeFileSync(join(dir, testFile), '// test ' + caseId + '\n')
    const at = new Date().toISOString()
    const library = join(dir, 'docs/cases')
    mkdirSync(join(library, 'runs', caseId, runId), { recursive: true })
    const runBy = { preset: 'reviewer', sessionId: 'sess-r', taskId }
    const command = 'node ' + testFile
    writeFileSync(join(library, 'runs', caseId, runId, 'run.json'), JSON.stringify({ runId, at, exitCode: 0, passed: true, runBy, head: 'green-' + caseId, coveredCriterionIds: [criterion], commandSha256: sha(command) }, null, 2))
    const record = {
      schemaVersion: 1, id: caseId, title: caseId, requirement: 'R-2', kind: 'regression', status: 'verified', source: 'agent', automated: true,
      testPath: testFile, runCommand: command, human: { what: 'w', why: 'w', status: 's', fromYou: 'q' }, steps: [], expected: 'e', tags: [],
      surfaceFiles: [{ path: 'product.txt', sha256: sha(readFileSync(join(dir, 'product.txt'))) }], linkedTaskId: taskId, reqId: 'R-2',
      criterionId: criterion, coveredCriterionIds: [criterion], authorRole: 'orchestrator', authorPreset: 'orchestrator', purpose: 'acceptance',
      testHash: sha(readFileSync(join(dir, testFile))),
      lastVerified: { at, command, exitCode: 0, runId, source: 'runner', runBy, cwd: dir },
      runs: [{ runId, mode: 'green', exitCode: 0, passed: true, at, runBy, head: 'green-' + caseId, coveredCriterionIds: [criterion] }],
      redFirst: { at, runId: 'red-' + runId, exitCode: 1, control: 'forced', command, source: 'wrong-product', redSource: 'runner', cwd: '/tmp/other-tree', head: 'red-' + caseId },
      failsWhen: 'f', trigger: 't', oracle: 'o', realism: 'r', realismReviewedBy: 'human', realismReviewedAt: at, provenance: 'runner', revision: 1,
    }
    writeFileSync(join(library, caseId + '.json'), JSON.stringify(record, null, 2))
  }
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, '.dsh/taskboard.json')
  const linksPath = join(dir, 'links.json')
  const task = (id, reqId, status) => ({ id, revision: 1, title: id, status, priority: 'normal', chatId: 'root', caseIds: [], childSessionIds: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), role: 'BACKEND', preset: 'backend', reqIds: [reqId], result: { summary: 'done ' + id, evidence: ['cmd'] }, verification: 'proof' })
  const board = { version: 1, revision: 1, tasks: [task('task-A', 'R-A', 'review'), task('task-B', 'R-B', 'review'), task('task-C', 'R-B', 'open')], agents: [] }
  writeFileSync(boardPath, JSON.stringify(board, null, 2) + '\n')
  createStore({ boardPath, logger: { warn() {} } }).append({ at: new Date().toISOString(), op: 'genesis', version: 1, revision: board.revision, rows: board.tasks, removed: [] })
  return { dir, boardPath, linksPath }
}

function harness(dir, boardPath, linksPath) {
  const registry = new Map()
  const tools = new Map()
  const guards = []
  const listeners = []
  const agent = { id: 'root', session: { header: { cwd: dir } }, ctx: { tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard(fn) { guards.push(fn) } } } }
  const ctx = {
    provide(name, svc) { registry.set(name, svc); return svc }, effect(fn) { return fn() },
    on(name, fn) { listeners.push([name, fn]) }, get(name) { return registry.get(name) }, logger: { warn() {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} },
    commands: { register() {} }, systemPrompt: { getSectionOrder() { return [] }, section() { return () => {} } },
  }
  ctx.provide('cases', { runVerdict: (cwd, query = {}) => runVerdictOf(cwd, { ...query, dir: join(cwd, 'docs/cases') }) })
  applyAnalysis(ctx, { dir: 'docs/analysis' })
  applyTaskboard(ctx, { file: boardPath, linksFile: linksPath })
  for (const [name, fn] of listeners) if (name === 'agent/created') fn({ agent })
  return {
    registry,
    async call(name, args) {
      for (const guard of guards) { const refusal = guard({ name, arguments: args, agent }); if (typeof refusal === 'string') return { guard: refusal } }
      const tool = tools.get(name)
      if (tool === undefined) return { missing: name }
      return tool.execute(args, { agent })
    },
  }
}
const recordOf = (dir) => JSON.parse(readFileSync(join(dir, 'docs/analysis/r2-proof.json'), 'utf8'))
const evidenceOf = (rec, taskId) => rec.trace.flatMap((row) => row.tasks.filter((task) => task.taskId === taskId).flatMap((task) => (task.evidence ?? []).map((entry) => entry.runId)))
const statusOf = (rec, reqId) => rec.requirements.find((row) => row.id === reqId)?.status
const setTaskC = (f, status) => {
  const board = JSON.parse(readFileSync(f.boardPath, 'utf8'))
  board.tasks.find((task) => task.id === 'task-C').status = status
  writeFileSync(f.boardPath, JSON.stringify(board, null, 2) + '\n')
  createStore({ boardPath: f.boardPath, logger: { warn() {} } }).append({ at: new Date().toISOString(), op: 'update', revision: board.revision, rows: board.tasks, removed: [] })
}
const runs = { a: [{ caseId: 'case-a', runId: 'run-A', coveredCriterionIds: ['A-AC-1'] }], b: [{ caseId: 'case-b', runId: 'run-B', coveredCriterionIds: ['B-AC-1'] }] }
const cleanup = (f) => rmSync(f.dir, { recursive: true, force: true })

// 1. Ordinary close A with A's own run: A done, R-A proven, run-A in the trace.
{
  const f = fixture(); const h = harness(f.dir, f.boardPath, f.linksPath)
  const out = await h.call('task_close', { id: 'task-A', resultSummary: 'done A', resultEvidence: ['cmd'], resultRuns: runs.a })
  const rec = recordOf(f.dir)
  check('AC-1 single close A with its own run confirms A and writes run-A',
    out?.ok === true && out.task?.status === 'done' && statusOf(rec, 'R-A') === 'proven' && evidenceOf(rec, 'task-A').includes('run-A'),
    JSON.stringify({ out: out?.guard ?? out?.ok, ra: statusOf(rec, 'R-A'), ev: evidenceOf(rec, 'task-A') }))
  cleanup(f)
}
// 2. Ordinary close B with A's run: B is not confirmed; A's run never reaches B's trace.
{
  const f = fixture(); const h = harness(f.dir, f.boardPath, f.linksPath)
  const out = await h.call('task_close', { id: 'task-B', resultSummary: 'done B', resultEvidence: ['cmd'], resultRuns: runs.a })
  const rec = recordOf(f.dir)
  check('AC-1 closing B with A\'s run does not confirm B',
    statusOf(rec, 'R-B') === 'unverified' && !evidenceOf(rec, 'task-B').includes('run-A'),
    JSON.stringify({ out: out?.guard ?? out?.ok, rb: statusOf(rec, 'R-B'), ev: evidenceOf(rec, 'task-B') }))
  cleanup(f)
}
// 3. Batch close with results[].runs: each task proves its own requirement with its own run.
{
  const f = fixture(); const h = harness(f.dir, f.boardPath, f.linksPath)
  setTaskC(f, 'cancelled') // A and B are the last outstanding task of their requirement
  const out = await h.call('task_close', {
    ids: ['task-A', 'task-B'],
    results: [{ id: 'task-A', runs: runs.a }, { id: 'task-B', runs: runs.b }],
    resultSummary: 'done batch',
    resultEvidence: ['cmd'],
  })
  const rec = recordOf(f.dir)
  const ok = out?.ok === true && statusOf(rec, 'R-A') === 'proven' && statusOf(rec, 'R-B') === 'proven' &&
    evidenceOf(rec, 'task-A').includes('run-A') && evidenceOf(rec, 'task-B').includes('run-B')
  check('AC-2 batch close with results[].runs confirms each task with its own run', ok,
    JSON.stringify({ out: out?.guard ?? out?.ok, results: out?.results, ra: statusOf(rec, 'R-A'), rb: statusOf(rec, 'R-B'), evA: evidenceOf(rec, 'task-A'), evB: evidenceOf(rec, 'task-B') }))
  if (out?.guard !== undefined) notes.push('precheck refused the batch per-task close: ' + out.guard)
  cleanup(f)
}
// 4. Common resultRuns does not confirm the neighbour with A's run.
{
  const f = fixture(); const h = harness(f.dir, f.boardPath, f.linksPath) // task-C stays open: B is not the last task
  const out = await h.call('task_close', { ids: ['task-A', 'task-B'], resultRuns: runs.a, resultSummary: 'done common', resultEvidence: ['cmd'] })
  const rec = recordOf(f.dir)
  check('AC-2 a common resultRuns does not confirm the neighbour with A\'s run',
    statusOf(rec, 'R-B') === 'unverified' && !evidenceOf(rec, 'task-B').includes('run-A'),
    JSON.stringify({ out: out?.guard ?? out?.ok, results: out?.results, ra: statusOf(rec, 'R-A'), rb: statusOf(rec, 'R-B'), evB: evidenceOf(rec, 'task-B') }))
  cleanup(f)
}
// 5. Direct proofRuns rejects the foreign run.
{
  const f = fixture(); const h = harness(f.dir, f.boardPath, f.linksPath)
  const out = await h.call('analysis_upsert', {
    initiative: 'r2-proof', expectedRev: 1,
    human: { what: 'Проверка', why: 'Проверка', status: 'в работе', fromYou: 'q' },
    patch: { requirements: [{ id: 'R-B', status: 'proven' }] },
    proofRuns: [{ requirementId: 'R-B', taskId: 'task-B', caseId: 'case-a', runId: 'run-A' }],
  })
  const rec = recordOf(f.dir)
  check('AC-3 direct proofRuns rejects the foreign run',
    out?.ok === false && out.code === 'independent_evidence_required' && statusOf(rec, 'R-B') === 'unverified',
    JSON.stringify({ out, rb: statusOf(rec, 'R-B') }))
  cleanup(f)
}
notes.push('build: taskboard ' + build.taskboard + ', analysis ' + build.analysis + ', store ' + build.store)
notes.push('precheck reads runs from args.resultRuns or args.result.runs (plugins/analysis/analysis.mjs:626-628); results[].runs is not read there')
process.exit(summarize())
