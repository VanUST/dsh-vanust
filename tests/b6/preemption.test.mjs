/*
PROOF: an incident preempts active work through pause+checkpoint, and resume loses nothing; Behavior: taskboard.pause writes checkpoint {step, total, done, remaining, result}, task_resume keeps steps, stepsDone and result and leaves the checkpoint on the row, preemptActiveWork pauses every other active non-incident task and skips the incident, and the delegate_task incident branch uses the taskboard pause with no session-pause API.
Fails when: a pause has no checkpoint, resume clears steps/result, the incident is paused, or preemption bypasses the taskboard seam with a session pause.
Production path: plugins/taskboard/taskboard.mjs (checkpointOf, pause, resume, rows projection) and plugins/orchestrator/orchestrator.mjs (preemptActiveWork, delegate_task incident branch).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/taskboard/taskboard.mjs'
import { preemptActiveWork } from '../../plugins/orchestrator/orchestrator.mjs'
import { createDelegateTask } from '../../plugins/orchestrator/lib/orch-delegate-schema.mjs'

function board(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-b6-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = { logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

function driver(rows) {
  const calls = { create: [], pause: [], sessionPause: 0 }
  const taskboard = {
    agents: () => [], findAgent: () => undefined, list: () => rows, get: () => undefined,
    create: (cwd, input) => { calls.create.push(input); return { ok: true, id: 'task-incident', revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] } },
    update: () => ({ ok: true, task: { id: 'task-incident', revision: 2 } }), note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }), linkChild: () => ({ ok: true, task: { id: 'task-incident' } }),
    pause: (cwd, input) => { calls.pause.push(input); return { ok: true, task: { id: input.id, status: 'paused' } } },
  }
  const sessionPause = () => { calls.sessionPause++ }
  const ctx = {
    logger: { warn() {}, info() {} }, get: (name) => name === 'taskboard' ? taskboard : undefined,
    subagents: { getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }), startActivation: async () => ({ childId: 'child-1' }), sendMessage: async () => {}, interrupt() {}, pauseSession: sessionPause, pauseActivation: sessionPause, resumeSession: sessionPause },
  }
  const tool = createDelegateTask({ ctx, provider: 'spawn', childProvider: 'deepseek-official', childModel: 'deepseek-flash', maxBriefChars: 20000 })
  const agent = { id: 'chat-1', session: { header: { id: 'chat-1', cwd: process.cwd() } } }
  return { calls, delegate: (args) => tool.execute(args, { agent, signal: new AbortController().signal }) }
}

const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', role: 'BACKEND', caseIds: [], childSessionIds: [], children: [], steps: ['one', 'two', 'three'], stepsDone: 2, result: { summary: 'two steps done', evidence: ['run'] }, createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', ...overrides })

test('a pause writes the checkpoint and a resume keeps steps and result', (t) => {
  const { dir, service } = board(t, [row('task-1')])
  const paused = service.pause(dir, { id: 'task-1', parentSessionId: 'sess-1' })
  assert.equal(paused.ok, true, JSON.stringify(paused))
  assert.equal(paused.task.status, 'paused')
  assert.deepEqual([paused.task.checkpoint.step, paused.task.checkpoint.total, paused.task.checkpoint.done, paused.task.checkpoint.remaining], [2, 3, ['one', 'two'], ['three']])
  assert.equal(paused.task.checkpoint.result.summary, 'two steps done')
  const resumed = service.resume(dir, { id: 'task-1' })
  assert.equal(resumed.ok, true, JSON.stringify(resumed))
  assert.deepEqual([resumed.task.status, resumed.task.steps, resumed.task.stepsDone, resumed.task.result, resumed.task.checkpoint.step], ['active', ['one', 'two', 'three'], 2, { summary: 'two steps done', evidence: ['run'] }, 2])
  assert.equal(service.list(dir).find((entry) => entry.id === 'task-1').checkpoint.step, 2, 'the projection carries the checkpoint')
})

test('an incident preempts other active work, not itself and not a review row', () => {
  const calls = []
  const fake = { list: () => [row('task-active'), row('task-incident', { class: 'incident' }), row('task-review', { status: 'review' })], pause: (cwd, input) => { calls.push(input.id); return { ok: true, task: { id: input.id, status: 'paused', checkpoint: { step: 2 } } } } }
  const outcomes = preemptActiveWork(fake, '/tmp', { chatId: 'chat-1', parentSessionId: 'sess-1', incidentId: 'task-incident' })
  assert.deepEqual(calls, ['task-active'])
  assert.equal(outcomes.length, 1)
  assert.equal(outcomes[0].id, 'task-active')
})

test('preemption uses the taskboard pause, not a new activation or a session pause', async () => {
  const rows = [row('task-active'), row('task-incident', { class: 'incident', status: 'active' }), row('task-review', { status: 'review' })]
  const { calls, delegate } = driver(rows)
  const result = await delegate({ title: 'Incident', role: 'BACKEND', objective: 'restore', acceptance: ['measured'], chore: true, choreReason: 'incident', class: 'incident', classBy: { by: 'owner' } })
  assert.equal(result.taskId, 'task-incident', JSON.stringify(result))
  assert.deepEqual(calls.pause.map((input) => [input.id, input.actor, input.parentSessionId, input.chatId]), [['task-active', 'orchestrator', 'chat-1', 'chat-1']], 'the incident branch does not pause the other active work through taskboard.pause')
  assert.equal(calls.sessionPause, 0, 'the orchestrator invented a session pause')
})
