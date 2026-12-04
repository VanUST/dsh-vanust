/*
PROOF: an incident preempts active work through pause+checkpoint, and resume loses nothing
Behavior: taskboard.pause writes checkpoint {step, total, done, remaining, result}; task_resume
  keeps the steps, stepsDone and result and leaves the checkpoint on the row; the orchestrator's
  preemptActiveWork pauses every other active non-incident task and skips the incident; the
  cooperative path is the existing taskboard pause (which interrupts the linked child through the
  runtime) - no new start path, no session-pause API.
Fails when: a pause has no checkpoint, resume clears steps/result, the incident is paused, or the
  preemption bypasses the seam with a new activation/interrupt shape.
Production path: plugins/taskboard/taskboard.mjs (checkpointOf, pause, resume, rows projection)
  and plugins/orchestrator/orchestrator.mjs (preemptActiveWork, delegate_task incident branch).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/taskboard/taskboard.mjs'
import { preemptActiveWork } from '../../plugins/orchestrator/orchestrator.mjs'

function board(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-b6-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', role: 'BACKEND', caseIds: [], childSessionIds: [], children: [], steps: ['one', 'two', 'three'], stepsDone: 2, result: { summary: 'two steps done', evidence: ['run'] }, createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', ...overrides })

test('a pause writes the checkpoint and a resume keeps steps and result', (t) => {
  const { dir, service } = board(t, [row('task-1')])
  const paused = service.pause(dir, { id: 'task-1', parentSessionId: 'sess-1' })
  assert.equal(paused.ok, true, JSON.stringify(paused))
  assert.equal(paused.task.status, 'paused')
  assert.deepEqual(paused.task.checkpoint.done, ['one', 'two'])
  assert.deepEqual(paused.task.checkpoint.remaining, ['three'])
  assert.equal(paused.task.checkpoint.step, 2)
  assert.equal(paused.task.checkpoint.total, 3)
  assert.equal(paused.task.checkpoint.result.summary, 'two steps done')
  const resumed = service.resume(dir, { id: 'task-1' })
  assert.equal(resumed.ok, true, JSON.stringify(resumed))
  assert.equal(resumed.task.status, 'active')
  assert.deepEqual(resumed.task.steps, ['one', 'two', 'three'])
  assert.equal(resumed.task.stepsDone, 2)
  assert.deepEqual(resumed.task.result, { summary: 'two steps done', evidence: ['run'] })
  assert.equal(resumed.task.checkpoint.step, 2, 'the checkpoint survives the resume')
  const listed = service.list(dir).find((entry) => entry.id === 'task-1')
  assert.equal(listed.checkpoint.step, 2, 'the projection carries the checkpoint')
})

test('an incident preempts other active work, not itself and not a review row', () => {
  const calls = []
  const fake = {
    list: () => [row('task-active'), row('task-incident', { class: 'incident' }), row('task-review', { status: 'review' })],
    pause: (cwd, input) => { calls.push(input.id); return { ok: true, task: { id: input.id, status: 'paused', checkpoint: { step: 2 } } } },
  }
  const outcomes = preemptActiveWork(fake, '/tmp', { chatId: 'chat-1', parentSessionId: 'sess-1', incidentId: 'task-incident' })
  assert.deepEqual(calls, ['task-active'])
  assert.equal(outcomes.length, 1)
  assert.equal(outcomes[0].id, 'task-active')
})

test('preemption uses the taskboard pause, not a new activation or a session pause', () => {
  const orchestrator = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
  assert.match(orchestrator, /preemptActiveWork\(taskboard, taskCwd, \{ chatId, parentSessionId: parent\.id, incidentId: task\.id \}\)/, 'the incident branch does not preempt')
  assert.equal(/pauseSession|pauseActivation|resumeSession/.test(orchestrator), false, 'the orchestrator invented a session pause')
  const taskboard = readFileSync(join(process.cwd(), 'plugins/taskboard/taskboard.mjs'), 'utf8')
  assert.match(taskboard, /task\.checkpoint = checkpointOf\(task\)/, 'pause writes no checkpoint')
  assert.match(taskboard, /checkpointOf\(task\)/, 'the checkpoint helper is gone')
})
