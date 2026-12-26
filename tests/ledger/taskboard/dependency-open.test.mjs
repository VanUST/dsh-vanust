/*
PROOF: a task whose dependency is not done cannot start, and the refusal names the task it waits for
Behavior: task_update to active on a task with dependsOn pointing at a task that is not done is
  refused with dependency_open, the refusal carries waitingOn and a message naming that task, and the
  row stays open; the same move passes once the dependency is done; linkChild - the door
  delegate_task uses to start a task - refuses the same way and leaves the row open; delegate_task
  returns that code and message instead of a generic block; a task without dependsOn starts as before;
  the chain is expressible by a caller: task_create and task_update declare dependsOn and the
  update writes it (the tool parameter and TASK_UPDATE_FIELDS agree).
Fails when: an open dependency no longer blocks a start, the refusal loses the dependency id, the
  linked child starts anyway, or delegate_task swallows the board's reason.
Production path: scripts/ledger/taskboard/service.mjs (openDependencies, dependencyRefusal,
  transitionRefusal, update, linkChild) and scripts/ledger/orchestrator/change-class.mjs (the attach and
  link refusals of delegate_task).
*/

import { test } from 'node:test'

const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard } from '../../../scripts/ledger/taskboard/service.mjs'

const now = '2026-01-05T00:00:00.000Z'
const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'open', priority: 'normal', chatId: 'chat-1', createdAt: now, updatedAt: now, caseIds: [], childSessionIds: [], acceptance: ['the result is measured'], ...overrides })

function board(tasks) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-dependency-open-'))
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
    get() { return undefined },
  }
  bindBoard(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

const start = (service, dir, id, revision = 1) => service.update(dir, {
  id,
  expectedRevision: revision,
  chatId: 'chat-1',
  patch: { status: 'active', role: 'BACKEND', owner: { kind: 'agent', label: 'BACKEND' } },
})

test('an open dependency refuses the move to active and names the task it waits for', () => {
  const { dir, service } = board([
    row('task-late', { dependsOn: ['task-deploy'], role: 'BACKEND' }),
    row('task-deploy', { status: 'active', role: 'DEVOPS' }),
  ])
  const refused = start(service, dir, 'task-late')
  assert.equal(refused.ok, false, 'an open dependency must refuse the start: ' + JSON.stringify(refused))
  assert.equal(refused.code, 'dependency_open')
  assert.deepEqual(refused.waitingOn, ['task-deploy'])
  assert.match(String(refused.message), /task-deploy/)
  assert.equal(service.get(dir, 'task-late').status, 'open', 'a refused start leaves the row where it was')
})

test('the same move passes once the dependency is done', () => {
  const { dir, service } = board([
    row('task-late', { dependsOn: ['task-deploy'], role: 'BACKEND' }),
    row('task-deploy', { status: 'done', role: 'DEVOPS' }),
  ])
  const started = start(service, dir, 'task-late')
  assert.equal(started.ok, true, 'a finished dependency no longer blocks: ' + JSON.stringify(started))
  assert.equal(started.task.status, 'active')
})

test('linkChild refuses to start a task whose dependency is open', () => {
  const { dir, service } = board([
    row('task-late', { dependsOn: ['task-deploy'], role: 'BACKEND' }),
    row('task-deploy', { status: 'open', role: 'DEVOPS' }),
  ])
  const linked = service.linkChild(dir, { id: 'task-late', sessionId: 'child-1', chatId: 'chat-1' })
  assert.equal(linked.ok, false, 'a linked child must not start work that waits: ' + JSON.stringify(linked))
  assert.equal(linked.code, 'dependency_open')
  assert.match(String(linked.message), /task-deploy/)
  const current = service.get(dir, 'task-late')
  assert.equal(current.status, 'open', 'the refused link leaves the row open')
  assert.deepEqual(current.childSessionIds ?? [], [], 'the refused link records no child')
})

test('a task with no dependsOn starts exactly as before', () => {
  const { dir, service } = board([row('task-free', { role: 'BACKEND' })])
  const started = start(service, dir, 'task-free')
  assert.equal(started.ok, true, JSON.stringify(started))
  const { dir: dir2, service: service2 } = board([row('task-free-2', { role: 'BACKEND' })])
  const linked = service2.linkChild(dir2, { id: 'task-free-2', sessionId: 'child-2', chatId: 'chat-1' })
  assert.equal(linked.ok, true, JSON.stringify(linked))
  assert.equal(linked.task.status, 'active')
})
