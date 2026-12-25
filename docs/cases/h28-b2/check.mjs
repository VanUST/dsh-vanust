/*
PURPOSE   R-BUG-3 (B2): evidence belongs to its requirement (requirementId#AC-n and case.reqId
          fallback), task class is measured by changed ∩ scope, and a relink keeps verification only
          when the measured run names the same task.
INPUTS    Real analysis service and its case-library seam, real taskboard apply/close, and the real
          case tools on temporary data under /tmp.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-3; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { independentRun, independentService, ownerDocument } from '../../../plugins/analysis/test/proof-fixture.mjs'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'
import { createTools } from '../../../plugins/test-cases/lib/test-cases-tools.mjs'
const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const AT = '2026-01-05T00:00:00.000Z'
let failed = null; let step = 'start'; const dirs = []
try {
  step = 'evidence-attribution'
  const cwd = mkdtempSync(join(tmpdir(), 'h28-b2-')); dirs.push(cwd)
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  const requirement = (id) => ({ id, kind: 'FR', text: 'A.', acceptance: ['one'], capability: 'The owner can use it.', status: 'unverified', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'one' }] })
  const service = independentService()
  const made = await service.upsert(cwd, { human: HUMAN, initiative: 'b2', patch: {
    title: 'B2', requestedSolution: 'attribute evidence', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
    process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    invariants: [{ id: 'I-1', text: 'one' }], requirements: [requirement('R-A'), requirement('R-B')],
    trace: [{ requirementId: 'R-A', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }, { requirementId: 'R-B', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
    sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
  } })
  assert.equal(made.ok, true, 'record ready: ' + JSON.stringify(made))
  independentRun(cwd, { caseId: 'CASE-A', runId: 'RUN-A', taskId: 'TASK-1', criteria: ['AC-1'], analysisRecord: 'b2', requirementId: 'R-A' })
  const out = service.recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-A', runId: 'RUN-A', requirementId: 'R-A', coveredCriterionIds: ['AC-1'] }], dryRun: false })
  assert.equal(out.ok, true, 'recordEvidence succeeds: ' + JSON.stringify(out))
  const record = JSON.parse(readFileSync(join(cwd, 'docs', 'analysis', 'b2.json'), 'utf8'))
  const a = record.trace.find((row) => row.requirementId === 'R-A')
  const b = record.trace.find((row) => row.requirementId === 'R-B')
  assert.equal(a.tasks[0].evidence.length, 1, 'named requirement gets the run')
  assert.equal(b.tasks[0].evidence.length, 0, 'another requirement does not get the run')
  assert.equal(record.requirements.find((row) => row.id === 'R-B').status, 'unverified', 'the other requirement is not proven')

  step = 'class-changed-intersect-scope'
  const tree = mkdtempSync(join(tmpdir(), 'h28-b2-tree-')); dirs.push(tree)
  const write = (path, text) => { mkdirSync(join(tree, path.split('/').slice(0, -1).join('/')), { recursive: true }); writeFileSync(join(tree, path), text) }
  write('plugins/a.mjs', 'export const a = 1\n'); write('package.json', '{"name":"before"}\n')
  const git = (...args) => execFileSync('git', ['-c', 'user.email=probe@example.com', '-c', 'user.name=Probe', ...args], { cwd: tree, encoding: 'utf8' })
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD').trim()
  write('plugins/a.mjs', 'export const a = 2\n'); write('package.json', '{"name":"after"}\n')
  mkdirSync(join(tree, '.dsh'), { recursive: true })
  const row = { id: 'task-1', revision: 1, title: 'task-1', status: 'review', verification: 'proof', priority: 'normal', chatId: 'chat-1', parentSessionId: 'sess-1', scope: ['plugins/a.mjs'], changeClass: 'L1', baseCommit: base, result: { summary: 'done', evidence: ['proof'] }, caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT }
  writeFileSync(join(tree, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [row] }, null, 2) + '\n')
  const registry = new Map()
  registry.set('changeClass', { classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1') })
  const ctx = { logger: { warn() {}, info() {} }, provide(name, s) { registry.set(name, s); return s }, effect(fn) { fn(); return () => {} }, on() {}, get(name) { return registry.get(name) }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: join(tree, '.dsh', 'taskboard.json'), linksFile: join(tree, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const closed = registry.get('taskboard').close(tree, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, 'out-of-scope file does not raise the class: ' + JSON.stringify(closed))

  step = 'relink-preserves-measured-task'
  const lib = mkdtempSync(join(tmpdir(), 'h28-b2-cases-')); dirs.push(lib)
  mkdirSync(join(lib, 'docs', 'cases'), { recursive: true })
  const probe = "import { readFileSync } from 'node:fs'; if (readFileSync(new URL('./surface.txt', import.meta.url), 'utf8').trim() !== 'v1') process.exit(1); console.log('probe ok')\n"
  writeFileSync(join(lib, 'probe.mjs'), probe); writeFileSync(join(lib, 'surface.txt'), 'v1\n')
  const wrong = mkdtempSync(join(tmpdir(), 'h28-b2-wrong-')); dirs.push(wrong)
  writeFileSync(join(wrong, 'probe.mjs'), probe); writeFileSync(join(wrong, 'surface.txt'), 'v2\n')
  execFileSync('git', ['init', '-q'], { cwd: wrong }); execFileSync('git', ['-C', wrong, 'add', '.'], { stdio: 'ignore' }); execFileSync('git', ['-C', wrong, '-c', 'user.email=test@example.invalid', '-c', 'user.name=test', 'commit', '-q', '-m', 'wrong product'], { stdio: 'ignore' })
  const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'tester' })
  const exec = (cwd, preset) => ({ agent: { session: { id: 'sess-' + preset, header: { cwd, agentPreset: preset } } } })
  const madeCase = await tools.case_record.execute({ human: HUMAN, title: 'B2 relink probe', requirement: 'B2 relink', expected: 'the probe exits 0', automated: true, testPath: 'probe.mjs', runCommand: 'node probe.mjs', reqId: 'R-BUG-3', authorRole: 'tester', surfaceFiles: ['surface.txt'], failsWhen: 'the probe exits non-zero', trigger: 'node probe.mjs', oracle: 'the probe exits 0', realism: 'B2 API acceptance', realismReviewedBy: 'orchestrator', realismReviewedAt: '2026-12-23T00:00:00.000Z', linkedTaskId: 'task-a' }, exec(lib, 'tester'))
  assert.equal(madeCase.ok, true, 'relink fixture case recorded: ' + JSON.stringify(madeCase))
  const caseId = madeCase.case.id
  let rec = await tools.case_get.execute({ id: caseId }, exec(lib, 'tester'))
  const red = await tools.case_run.execute({ id: caseId, expectedRevision: rec.case.revision, mode: 'red', redSource: 'wrong-product', cwd: wrong }, exec(lib, 'tester'))
  assert.equal(red.ok, true, 'relink fixture red: ' + JSON.stringify(red))
  rec = await tools.case_get.execute({ id: caseId }, exec(lib, 'tester'))
  const green = await tools.case_run.execute({ id: caseId, expectedRevision: rec.case.revision }, exec(lib, 'reviewer'))
  assert.equal(green.ok, true, 'relink fixture green: ' + JSON.stringify(green))
  rec = await tools.case_get.execute({ id: caseId }, exec(lib, 'tester'))
  assert.equal(rec.case.status, 'verified')
  const same = await tools.case_update.execute({ human: HUMAN, id: caseId, expectedRevision: rec.case.revision, linkedTaskId: 'task-a' }, exec(lib, 'tester'))
  assert.equal(same.ok, true, 'relink to the measured task succeeds: ' + JSON.stringify(same))
  assert.equal(same.case.status, 'verified', 'relink to the measured task keeps verified')
  rec = await tools.case_get.execute({ id: caseId }, exec(lib, 'tester'))
  const other = await tools.case_update.execute({ human: HUMAN, id: caseId, expectedRevision: rec.case.revision, linkedTaskId: 'task-b' }, exec(lib, 'tester'))
  assert.equal(other.ok, true, 'relink to another task succeeds: ' + JSON.stringify(other))
  assert.equal(other.case.status, 'stale', 'relink to another task resets verified')


  step = 'bare-ac-fallback-case-reqid'
  const cwd2 = mkdtempSync(join(tmpdir(), 'h28-b2-bare-')); dirs.push(cwd2)
  mkdirSync(join(cwd2, 'docs', 'analysis'), { recursive: true })
  const service2 = independentService()
  const made2 = await service2.upsert(cwd2, { human: HUMAN, initiative: 'b2b', patch: {
    title: 'B2b', requestedSolution: 'fallback', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
    process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    invariants: [{ id: 'I-1', text: 'one' }], requirements: [requirement('R-A'), requirement('R-B')],
    trace: [{ requirementId: 'R-A', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-2', evidence: [] }] }, { requirementId: 'R-B', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-2', evidence: [] }] }],
    sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
  } })
  assert.equal(made2.ok, true, 'bare fallback record ready: ' + JSON.stringify(made2))
  independentRun(cwd2, { caseId: 'CASE-F', runId: 'RUN-F', taskId: 'TASK-2', criteria: ['AC-1'], analysisRecord: 'b2b', requirementId: 'R-A' })
  const casePath = join(cwd2, 'docs', 'cases', 'CASE-F.json')
  const caseJson = JSON.parse(readFileSync(casePath, 'utf8')); caseJson.reqId = 'R-A'; writeFileSync(casePath, JSON.stringify(caseJson, null, 2) + '\n')
  const out2 = service2.recordEvidence(cwd2, { taskId: 'TASK-2', runs: [{ caseId: 'CASE-F', runId: 'RUN-F', coveredCriterionIds: ['AC-1'] }], dryRun: false })
  assert.equal(out2.ok, true, 'bare AC-n fallback succeeds: ' + JSON.stringify(out2))
  const rec2 = JSON.parse(readFileSync(join(cwd2, 'docs', 'analysis', 'b2b.json'), 'utf8'))
  assert.equal(rec2.trace.find((row) => row.requirementId === 'R-A').tasks[0].evidence.length, 1, 'case.reqId maps bare AC-1 to R-A')
  assert.equal(rec2.trace.find((row) => row.requirementId === 'R-B').tasks[0].evidence.length, 0, 'bare AC-1 does not map to R-B')

  step = 'needs-run-deferred-and-resultrun-attribution'
  const board = mkdtempSync(join(tmpdir(), 'h28-b2-board-')); dirs.push(board)
  mkdirSync(join(board, '.dsh'), { recursive: true })
  const mkRow = (id, extra = {}) => ({ id, revision: 1, title: id, status: 'review', verification: 'proof', priority: 'normal', chatId: 'chat-1', parentSessionId: 'sess-1', result: { summary: 'done', evidence: ['proof'] }, caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT, ...extra })
  const rows = [mkRow('task-deferred', { reqIds: ['R-A'] }), mkRow('task-run', { reqIds: ['R-B'] })]
  writeFileSync(join(board, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const reg = new Map(); const captured = new Map(); const calls = []
  const analysis = { list: () => ({ records: [{ id: 'b2', ok: true }] }), read: () => ({ ok: true, record: { requirements: [{ id: 'R-A', status: 'deferred' }, { id: 'R-B', status: 'unverified' }] } }), recordEvidence: (cwd, input) => { calls.push(input); return { ok: true } } }
  reg.set('analysis', analysis)
  const bctx = { logger: { warn() {}, info() {} }, provide(n, v) { reg.set(n, v); return v }, effect(fn) { fn(); return () => {} }, on() {}, get(n) { return reg.get(n) }, tools: { register(t) { captured.set(t.name, t); return () => {} } }, commands: { register() { return () => {} } } }
  apply(bctx, { file: join(board, '.dsh', 'taskboard.json'), linksFile: join(board, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const closeTool = captured.get('task_close')
  assert.ok(closeTool, 'task_close is registered')
  const bexec = { agent: { id: 'chat-1', session: { header: { cwd: board } } } }
  const deferredClose = await closeTool.execute({ id: 'task-deferred' }, bexec)
  assert.equal(deferredClose.ok, true, 'a deferred requirement needs no run: ' + JSON.stringify(deferredClose))
  const runClose = await closeTool.execute({ id: 'task-run', resultRuns: [{ caseId: 'CASE-A', runId: 'RUN-A', requirementId: 'R-B', coveredCriterionIds: ['AC-1'] }] }, bexec)
  assert.equal(runClose.ok, true, 'a close with resultRuns succeeds: ' + JSON.stringify(runClose))
  assert.ok(calls.some((c) => c.runs?.[0]?.requirementId === 'R-B'), 'resultRuns.requirementId reaches the analysis record: ' + JSON.stringify(calls))

  step = 'case-author-task-closes-on-own-run'
  const board2 = mkdtempSync(join(tmpdir(), 'h28-b2-author-')); dirs.push(board2)
  mkdirSync(join(board2, '.dsh'), { recursive: true })
  writeFileSync(join(board2, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [mkRow('task-author', { role: 'TESTER', preset: 'tester', verification: 'independent', scope: ['docs/cases'], criteria: [{ id: 'AC-1', text: 'x' }] })] }, null, 2) + '\n')
  const reg2 = new Map(); let askedContext = null
  reg2.set('cases', { gateForTask(cwd, id, context) { askedContext = context ?? {}; return { ok: true, blockers: [], evidence: [], errors: [] } } })
  const bctx2 = { logger: { warn() {}, info() {} }, provide(n, v) { reg2.set(n, v); return v }, effect(fn) { fn(); return () => {} }, on() {}, get(n) { return reg2.get(n) }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(bctx2, { file: join(board2, '.dsh', 'taskboard.json'), linksFile: join(board2, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const authorClose = reg2.get('taskboard').close(board2, { id: 'task-author', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(authorClose.ok, true, 'the case-author task closes: ' + JSON.stringify(authorClose))
  assert.equal(askedContext?.caseAuthorOnly, true, 'the case-author flag reaches the case gate')

  console.log(JSON.stringify({ ok: true, check: 'h28-b2', attribution: 'R-A only', class: 'changed∩scope', relink: true, bare: true, deferred: true, resultRun: true, caseAuthor: true }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h28-b2', failedAt: step, message: e instanceof Error ? e.message.slice(0, 900) : String(e) })) } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
