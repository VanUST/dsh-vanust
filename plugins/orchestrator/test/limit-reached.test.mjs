/*
PROOF: a reached limit stops only the work the plan item touches and leaves four owner choices
Behavior: limitReached reads the plan item links (task and linked requirement), pauses those tasks
  and their transitive dependsOn dependents through the taskboard service, leaves an independent
  active task running, records the reason and the four options on every affected task timeline,
  and returns the four choices.
Fails when: an affected task stays active, an independent task is paused, a dependent is missed,
  the four options are absent, or the reason/history is not written.
Production path: plugins/orchestrator/lib/orch-limit.mjs and plugins/taskboard/lib/service-lifecycle.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../../taskboard/taskboard.mjs'
import { LIMIT_OPTIONS, limitReached } from '../orchestrator.mjs'
import { apply as applyOrchestrator } from '../orchestrator.mjs'

const now = '2026-01-05T00:00:00.000Z'
const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', createdAt: now, updatedAt: now, caseIds: [], childSessionIds: [], acceptance: ['the result is measured'], role: 'BACKEND', owner: { kind: 'agent', label: 'BACKEND' }, ...overrides })

function board(tasks) {
  const dir = mkdtempSync(join(tmpdir(), 'orchestrator-limit-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 5, tasks }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} }, guard() {} },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard'), ctx, tools }
}

test('a reached limit pauses the plan work and dependents, keeps the independent row active, and returns four options', async () => {
  const { dir, service } = board([
    row('task-core', { reqIds: ['REQ-1'] }),
    row('task-dependent', { dependsOn: ['task-core'] }),
    row('task-open-dependent', { status: 'open', dependsOn: ['task-core'] }),
    row('task-independent'),
  ])
  const plan = {
    id: 'PLAN-011',
    frontmatter: {
      id: 'PLAN-011',
      kind: 'plan',
      links: [{ kind: 'req', id: 'REQ-1', hash: 'x' }],
      timeLimit: { limit: '2h' },
    },
  }
  const projectState = { get: async (_cwd, id) => id === 'PLAN-011' ? { ok: true, ...plan } : { ok: false, code: 'not_found' } }
  const result = await limitReached({ cwd: dir, chatId: 'chat-1', parentSessionId: 'root-1', planId: 'PLAN-011', reason: 'время вышло', projectState, taskboard: service })
  assert.equal(result.ok, true, 'the limit flow should succeed: ' + JSON.stringify(result))
  assert.deepEqual(result.options, [...LIMIT_OPTIONS])
  assert.equal(result.options.length, 4)
  assert.deepEqual(result.affected, ['task-core', 'task-dependent', 'task-open-dependent'])
  assert.equal(service.get(dir, 'task-core').status, 'paused')
  assert.equal(service.get(dir, 'task-dependent').status, 'paused')
  assert.equal(service.get(dir, 'task-open-dependent').status, 'paused')
  assert.equal(service.get(dir, 'task-independent').status, 'active')
  const paused = service.get(dir, 'task-core').timeline.find((entry) => entry.kind === 'paused')
  assert.match(paused.text, /время вышло/)
  assert.equal(paused.reason, 'время вышло')
  const note = service.get(dir, 'task-dependent').timeline.find((entry) => entry.kind === 'note')
  assert.ok(note.text.includes('Продолжить с пересмотренной оценкой'))
  assert.ok(note.text.includes('Сократить до минимального полезного результата'))
  assert.ok(note.text.includes('Остановить с сохранением доступного результата'))
  assert.ok(note.text.includes('Вернуться к предыдущему состоянию, если возможно'))
})

test('the existing task_stop tool routes a plan limit through the orchestrator and stops the plan work', async () => {
  const { dir, service, ctx, tools } = board([
    row('task-core', { reqIds: ['REQ-1'] }),
    row('task-dependent', { dependsOn: ['task-core'] }),
    row('task-independent'),
  ])
  const projectState = { get: async (_cwd, id) => id === 'PLAN-011' ? { ok: true, frontmatter: { id: 'PLAN-011', links: [{ kind: 'req', id: 'REQ-1' }] } } : { ok: false, code: 'not_found' } }
  ctx.provide('ccProjectState', projectState)
  ctx.systemPrompt = { getSectionOrder: () => undefined, section() {} }
  ctx.subagents = { getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }), async startActivation() { return { childId: 'unused' } }, async sendMessage() {}, interrupt() {} }
  applyOrchestrator(ctx, { promptSections: false })
  const tool = tools.get('task_stop')
  assert.ok(tool !== undefined, 'the existing task_stop tool must be registered')
  const result = await tool.execute({ planId: 'PLAN-011', reason: 'время вышло' }, { agent: { id: 'root-1', session: { header: { cwd: dir } } }, signal: new AbortController().signal })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.options.length, 4)
  assert.equal(service.get(dir, 'task-core').status, 'paused')
  assert.equal(service.get(dir, 'task-independent').status, 'active')
})
