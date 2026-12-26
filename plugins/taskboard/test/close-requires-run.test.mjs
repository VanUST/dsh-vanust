/*
PROOF: a close of a task that covers a requirement is refused without an accepted run
Behavior: task_close on a row with reqIds and no resultRuns is refused with needs_run, the
  message names the requirements and the missing run references, and nothing is written - the
  row keeps review, its revision and the board bytes. The same close with resultRuns hands the
  references to the Analysis Record (a dry run, then the write) and records them on the row; a
  run the Analysis Record refuses stops the close before the row changes. A task without reqIds
  closes as before, and the older refusals still fire first.
Fails when: a requirement task closes on a summary and evidence text alone - the shape that
  produced 754 closures with no run - or the board writes the row before the analysis admits
  the runs.
Production path: plugins/taskboard/taskboard.mjs (closeOne's run gate and its analysis handoff).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
/** The pre-fix module the case library's negative control runs, copied from git HEAD. */
const RED_FIRST_DIR = join(KIT, '.dsh', 'red-first')
const RED_FIRST = join(RED_FIRST_DIR, 'taskboard.mjs')
/** The module under test; TASKBOARD_MODULE points the same test at a previous revision. */
const MODULE = process.env.TASKBOARD_MODULE !== undefined && process.env.TASKBOARD_MODULE !== ''
  ? resolve(process.env.TASKBOARD_MODULE)
  : process.env.CASE_NEGATIVE_CONTROL === 'expect-pre-fix'
    ? RED_FIRST
    : join(KIT, 'plugins', 'taskboard', 'taskboard.mjs')
// A missing pre-fix module must FAIL the control, never silently run the fixed module. The
// module imports ./mirror.mjs, ./lib and ./language-rules.json, so the whole plugin is copied
// and only taskboard.mjs is taken from the earlier revision.
if (process.env.CASE_NEGATIVE_CONTROL === 'expect-pre-fix') {
  const missing = ['taskboard.mjs', 'mirror.mjs', 'lib/store.mjs', 'lib/journal.mjs', 'language-rules.json']
    .filter((path) => !existsSync(join(RED_FIRST_DIR, path)))
  if (missing.length > 0) {
    throw new Error(`CASE_NEGATIVE_CONTROL=expect-pre-fix needs the pre-fix module at ${RED_FIRST} with its siblings (missing: ${missing.join(', ')}). Copy the plugin, then the old module: cp -r plugins/taskboard ${RED_FIRST_DIR} && git show HEAD:plugins/taskboard/taskboard.mjs > ${RED_FIRST}`)
  }
}
const { apply } = await import(pathToFileURL(MODULE).href)

const AT = '2026-01-05T00:00:00.000Z'
const RUN = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }

const row = (id, overrides = {}) => ({
  id,
  revision: 1,
  title: id,
  status: 'review',
  verification: 'proof',
  priority: 'normal',
  chatId: 'chat-1',
  parentSessionId: 'sess-1',
  result: { summary: 'the work is done', evidence: ['node --test'] },
  caseIds: [],
  childSessionIds: [],
  createdAt: AT,
  updatedAt: AT,
  ...overrides,
})

/**
 * A board file, the plugin applied to it, and the public tool.
 *
 * The tool is exercised, not the service: resultRuns is the surface the close gate reads, and
 * the tool is what maps it onto the row's result.
 */
function harness(t, rows, analysis) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-needs-run-'))
  t.after(() => {})
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardFile = join(dir, '.dsh', 'taskboard.json')
  writeFileSync(boardFile, JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  if (analysis !== undefined) registry.set('analysis', analysis)
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: boardFile, linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  // Warm the board so the load-time settle has run before the bytes are compared.
  for (const entry of rows) service.get(dir, entry.id)
  const exec = { agent: { id: 'chat-1', session: { header: { cwd: dir } } } }
  return { dir, service, close: tools.get('task_close'), boardFile, exec }
}

test('a requirement task without a run is refused and writes nothing', async (t) => {
  const { dir, service, close, boardFile, exec } = harness(t, [row('task-req', { reqIds: ['REQ-365'] })])
  const before = readFileSync(boardFile, 'utf8')

  const refused = await close.execute({ id: 'task-req' }, exec)

  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'needs_run', JSON.stringify(refused))
  assert.deepEqual(refused.requirements, ['REQ-365'], JSON.stringify(refused))
  assert.match(refused.message, /REQ-365/, 'the refusal names the requirement')
  assert.match(refused.message, /resultRuns/, 'the refusal names the field that carries the run')
  // NOTHING IS WRITTEN: the row, its revision and the board bytes are the ones read before.
  assert.equal(service.get(dir, 'task-req').status, 'review')
  assert.equal(service.get(dir, 'task-req').revision, 1)
  assert.equal(readFileSync(boardFile, 'utf8'), before)
})

test('a close with resultRuns hands the run to the Analysis Record and records it on the row', async (t) => {
  const calls = []
  const analysis = {
    recordEvidence(cwd, input) {
      calls.push({ ...input })
      return { ok: true, dryRun: input.dryRun === true, written: 1, entries: [] }
    },
  }
  const { dir, service, close, exec } = harness(t, [row('task-req', { reqIds: ['REQ-365'] })], analysis)

  const closed = await close.execute({ id: 'task-req', resultRuns: [RUN] }, exec)

  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
  assert.deepEqual(service.get(dir, 'task-req').result.runs, [RUN], 'the references stay on the closed row')
  assert.equal(calls.length, 2, 'the board asks the record first, then writes the evidence')
  assert.equal(calls[0].dryRun, true, 'the first call is the admission check')
  assert.equal(calls[1].dryRun, undefined, 'the second call writes the evidence')
  assert.equal(calls[1].taskId, 'task-req')
  assert.deepEqual(calls[1].runs, [RUN])
})

test('a run the Analysis Record refuses stops the close before the row changes', async (t) => {
  const analysis = {
    recordEvidence() {
      return { ok: false, code: 'case_criterion_required', message: 'case "CASE-1" names no current criterion of requirement "REQ-365"' }
    },
  }
  const { dir, service, close, boardFile, exec } = harness(t, [row('task-req', { reqIds: ['REQ-365'] })], analysis)
  const before = readFileSync(boardFile, 'utf8')

  const refused = await close.execute({ id: 'task-req', resultRuns: [RUN] }, exec)

  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'case_criterion_required', JSON.stringify(refused))
  assert.equal(service.get(dir, 'task-req').status, 'review')
  assert.equal(service.get(dir, 'task-req').revision, 1)
  assert.equal(readFileSync(boardFile, 'utf8'), before)
})

test('a task without a requirement closes as before, with no run', async (t) => {
  const { close, exec } = harness(t, [row('task-plain')])
  const closed = await close.execute({ id: 'task-plain' }, exec)
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
})

test('the older close refusals still fire before the run gate', async (t) => {
  const { close, exec } = harness(t, [
    row('task-open', { status: 'active', reqIds: ['REQ-365'] }),
    row('task-nosummary', { reqIds: ['REQ-365'], result: { evidence: ['node --test'] } }),
  ])
  const open = await close.execute({ id: 'task-open' }, exec)
  const noSummary = await close.execute({ id: 'task-nosummary' }, exec)
  assert.equal(open.code, 'needs_review', JSON.stringify(open))
  assert.equal(noSummary.code, 'needs_result', JSON.stringify(noSummary))
})

test('a batch close accepts a shared run reference for every requirement row', async (t) => {
  const { dir, close, exec } = harness(t, [
    row('task-req-a', { reqIds: ['REQ-1'] }),
    row('task-req-b', { reqIds: ['REQ-2'] }),
  ])
  const out = await close.execute({ ids: ['task-req-a', 'task-req-b'], resultRuns: [RUN] }, exec)
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.equal(out.closed, 2, JSON.stringify(out))
  assert.deepEqual(out.results.map((entry) => entry.status), ['done', 'done'])
})

test('a batch close refuses the row whose own entry carries no run', async (t) => {
  const { close, exec } = harness(t, [
    row('task-req-a', { reqIds: ['REQ-1'] }),
    row('task-req-b', { reqIds: ['REQ-2'] }),
  ])
  // The per-task entry overrides the shared result for its task; the other row has no run.
  const out = await close.execute({ ids: ['task-req-a', 'task-req-b'], results: [{ id: 'task-req-a', runs: [RUN] }] }, exec)
  assert.equal(out.ok, false, JSON.stringify(out))
  assert.equal(out.closed, 1, JSON.stringify(out))
  const byId = new Map(out.results.map((entry) => [entry.id, entry]))
  assert.equal(byId.get('task-req-a').ok, true)
  assert.equal(byId.get('task-req-b').code, 'needs_run')
})
