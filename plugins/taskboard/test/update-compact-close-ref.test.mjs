/*
PROOF: task_update answers with the compact row the batch path uses, and task_close accepts
  case-library run references without rewriting their refusal
Behavior: task_update on a long row returns {id, ok, status, revision} and never the task,
  timeline or baseline, while task_get still returns the whole row; task_close hands the exact
  {caseId, runId, coveredCriterionIds} references to the Analysis Record and keeps its refusal
  message verbatim when a run is not admitted; the root orchestrator allow row grants no case_run.
Fails when: task_update carries the whole row again, the close loses the run references, the
  refusal text is paraphrased, or case_run returns to the root allow list.
Production path: plugins/taskboard/lib/apply-tools.mjs (task_update, task_close),
  plugins/taskboard/lib/service-owner.mjs (compact), profile/cordis.patch.yml (families.orchestrator.allow).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../taskboard.mjs'

const AT = '2026-01-05T00:00:00.000Z'
const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const RUN = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }

function harness(rows, analysis) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-update-close-ref-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const file = join(dir, '.dsh', 'taskboard.json')
  writeFileSync(file, JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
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
  apply(ctx, { file, linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  for (const row of rows) service.get(dir, row.id)
  const agent = { id: 'root-1', session: { header: { id: 'root-1', cwd: dir } } }
  return { dir, service, tools, file, agent }
}

test('task_update on a long row answers compact and keeps the row whole', async () => {
  const timeline = Array.from({ length: 5000 }, (_, at) => ({ at: AT, kind: 'edited', actor: 'orchestrator', text: 'history entry ' + at }))
  const baseline = { files: Array.from({ length: 200 }, (_, at) => ({ path: 'src/f' + at + '.mjs', hash: 'h' + at })) }
  const row = { id: 'TASK-1', revision: 7, title: 'long row', status: 'active', verification: 'proof', priority: 'normal', chatId: 'root-1', childSessionIds: [], createdAt: AT, updatedAt: AT, timeline, baseline }
  const { dir, service, tools, agent } = harness([row])
  const updated = await tools.get('task_update').execute({ id: 'TASK-1', expectedRevision: 7, title: 'short row', human: HUMAN }, { agent })
  assert.deepEqual(Object.keys(updated).sort(), ['id', 'ok', 'revision', 'status'], JSON.stringify(updated))
  assert.equal(updated.ok, true)
  assert.equal(updated.id, 'TASK-1')
  assert.equal(updated.revision, 8)
  assert.equal(updated.status, 'active')
  assert.equal('task' in updated, false, 'the answer must not carry the whole task')
  assert.ok(JSON.stringify(updated).length < 4096, 'the compact answer stayed small: ' + JSON.stringify(updated).length)
  const full = service.get(dir, 'TASK-1')
  assert.equal(full.title, 'short row')
  assert.equal(full.baseline.files.length, 200, 'the baseline stays in the row')
  assert.equal(full.timeline.at(-1).text, 'Task edited', 'the update reached the timeline')
})

test('task_close passes the run references through and keeps the refusal text verbatim', async () => {
  const refusal = 'run "RUN-1" is not a measured green run of case "CASE-1"'
  const calls = []
  const analysis = {
    recordEvidence(cwd, input) {
      calls.push({ ...input })
      if (input.dryRun === true && input.runs?.[0]?.runId === 'RUN-WRONG') return { ok: false, code: 'run_not_found', message: refusal }
      return { ok: true, dryRun: input.dryRun === true, written: 1, entries: [] }
    },
  }
  const row = (id, revision) => ({ id, revision, title: id, status: 'review', verification: 'proof', priority: 'normal', chatId: 'root-1', result: { summary: 'the work is done', evidence: ['node --test'] }, reqIds: ['REQ-1'], caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT })
  const { dir, service, tools, file, agent } = harness([row('task-ok', 1), row('task-bad', 1)], analysis)
  const close = tools.get('task_close')

  const closed = await close.execute({ id: 'task-ok', resultRuns: [RUN] }, { agent })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.deepEqual(service.get(dir, 'task-ok').result.runs, [RUN], 'the case-library references are accepted unchanged')
  assert.deepEqual(calls.at(-1).runs, [RUN])

  const before = readFileSync(file, 'utf8')
  const bad = { caseId: 'CASE-1', runId: 'RUN-WRONG', coveredCriterionIds: ['AC-1'] }
  const refused = await close.execute({ id: 'task-bad', resultRuns: [bad] }, { agent })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'run_not_found', JSON.stringify(refused))
  assert.equal(refused.message, refusal, 'the library refusal text is unchanged')
  assert.equal(service.get(dir, 'task-bad').status, 'review')
  assert.equal(readFileSync(file, 'utf8'), before, 'a refused close writes nothing')
})

test('the orchestrator allow row grants no case_run', () => {
  const profile = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'profile', 'cordis.patch.yml'), 'utf8')
  const lines = profile.split('\n').map((line) => line.trim())
  const familiesAt = lines.indexOf('families:')
  assert.notEqual(familiesAt, -1, 'the profile has no families block')
  const rootAt = lines.findIndex((line, index) => index > familiesAt && line === 'orchestrator:')
  const allowAt = lines.findIndex((line, index) => index > rootAt && line === 'allow:')
  const names = []
  for (let index = allowAt + 1; index < lines.length && lines[index].startsWith('- '); index += 1) names.push(lines[index].slice(2).trim())
  assert.equal(names.includes('case_run'), false, 'the root allow list names case_run: ' + names.join(','))
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
