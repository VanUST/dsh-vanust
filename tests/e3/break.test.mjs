/*
PROOF: an ambiguity stops the task with a structured break that the row and projection carry
Behavior: task_break writes {question, options, recommendation, rationale, at} on the task, moves it
  to blocked with the question as reason, and the rows projection carries break; an incomplete break
  (no question/options/recommendation) is refused with break_incomplete and writes nothing.
Fails when: the executor chooses for the owner, the row only carries a message, or an incomplete
  break still blocks the task.
Production path: scripts/ledger/taskboard/service.mjs (breakOf, service.break, task_break, rowsText).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../scripts/ledger/taskboard/service.mjs'

function board(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-break-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

const row = (id) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', role: 'BACKEND', caseIds: [], childSessionIds: [], createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' })

test('a complete break blocks the row and is visible in the projection', (t) => {
  const { dir, service } = board(t, [row('task-1')])
  const result = service.break(dir, {
    id: 'task-1',
    question: 'Which storage should the export use?',
    options: ['SQLite', 'JSON files'],
    recommendation: 'JSON files',
    rationale: 'the workspace already reads JSON projections',
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.task.status, 'blocked')
  assert.equal(result.task.break.question, 'Which storage should the export use?')
  assert.deepEqual(result.task.break.options, ['SQLite', 'JSON files'])
  assert.equal(result.task.break.recommendation, 'JSON files')
  assert.equal(result.task.reason, 'Which storage should the export use?')
  assert.ok(result.task.timeline.some((entry) => entry.kind === 'break' && entry.text.includes('Waits for the owner')))
  const listed = service.list(dir).find((entry) => entry.id === 'task-1')
  assert.equal(listed.status, 'blocked')
  assert.equal(listed.break.recommendation, 'JSON files')
})

test('an incomplete break is refused and writes nothing', (t) => {
  const { dir, service } = board(t, [row('task-1')])
  const noOptions = service.break(dir, { id: 'task-1', question: 'q', options: [], recommendation: 'r' })
  assert.equal(noOptions.code, 'break_incomplete', JSON.stringify(noOptions))
  const noRecommendation = service.break(dir, { id: 'task-1', question: 'q', options: ['a'], recommendation: ' ' })
  assert.equal(noRecommendation.code, 'break_incomplete')
  const after = service.get(dir, 'task-1')
  assert.equal(after.status, 'active')
  assert.equal(after.break, undefined)
})
