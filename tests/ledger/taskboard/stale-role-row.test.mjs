/*
PROOF: a role row whose child the runtime no longer holds stops counting as busy
Behavior: the first board load of a process compares every role row that still claims work with
  the runtime's live state (the agents registry's roster). A row whose recorded child is in
  neither the registry nor the roster is released the way `childEnded` releases it - status
  sleeping, currentTaskId null - while the sessionId stays, so the same task can still continue
  the recorded session. A row whose child the runtime runs is left active, and a composition
  without the agents service leaves every row exactly as it was: the ledger never invents a
  liveness flag.
Fails when: a child that died with its process (no subagent/end ever arrives) leaves its role
  row active with currentTaskId, so the next delegation reads a dead child as a busy socket
  (measured 2026-12-02: BACKEND 65173473 after a restart); or a load releases a row whose child
  is running; or a load without the runtime settles a row it cannot prove anything about.
Production path: scripts/ledger/taskboard/service.mjs (releaseGoneAgents, reconcileBoard, the
  load-time sweep, findAgent) over the childLiveness hook in apply.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'

const AT = '2026-01-05T00:00:00.000Z'
const CHILD = 'child-dead'

/** One active task whose linked child never wrote its own settle, and the role row it leased. */
function board() {
  return {
    version: 1,
    revision: 7,
    tasks: [{
      id: 'task-dead',
      revision: 2,
      title: 'work whose child died',
      status: 'active',
      priority: 'normal',
      role: 'BACKEND',
      preset: 'backend',
      chatId: 'chat-1',
      parentSessionId: 'root',
      childSessionIds: [CHILD],
      children: [{ sessionId: CHILD, label: 'BACKEND', role: 'BACKEND', status: 'active', startedAt: AT }],
      createdAt: AT,
      updatedAt: AT,
    }],
    agents: [{
      role: 'BACKEND',
      label: 'BACKEND',
      sessionId: CHILD,
      status: 'active',
      currentTaskId: 'task-dead',
      taskCount: 1,
      preset: 'backend',
      chatSessionId: 'chat-1',
      createdAt: AT,
      updatedAt: AT,
    }],
  }
}

/** The plugin on a temp board; `roster` is what the runtime holds (empty means the child is gone). */
function harness({ roster = [], withAgents = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-stale-role-'))
  const boardPath = join(dir, 'taskboard.json')
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(boardPath, JSON.stringify(board(), null, 2) + '\n')
  const root = { id: 'root', session: { header: { cwd: dir } } }
  const live = new Map(roster.map((entry) => [entry.id, entry]))
  live.set(root.id, { ...root, status: 'running' })
  const agents = {
    get(id) { return live.get(id) },
    list() { return [...live.values()] },
  }
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) {
      if (name === 'agents' && withAgents) return agents
      return undefined
    },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 5000 })
  const stored = () => JSON.parse(readFileSync(boardPath, 'utf8'))
  const row = () => stored().agents.find((entry) => entry.sessionId === CHILD)
  return { dir, service: registry.get('taskboard'), stored, row, boardPath }
}

test('the load releases a role row whose child the runtime no longer holds, keeping the recorded session', () => {
  const { dir, service, row } = harness({ roster: [] })
  const reconciled = service.reconcile(dir)
  assert.equal(reconciled?.ok, true, JSON.stringify(reconciled))
  assert.equal(reconciled.released?.length, 1, 'the reconcile result names the released row: ' + JSON.stringify(reconciled))
  assert.equal(reconciled.released[0].sessionId, CHILD)
  assert.equal(reconciled.released[0].taskId, 'task-dead', 'the release names the task the row was leased to')
  const released = row()
  assert.equal(released.status, 'sleeping', 'the dead child still counts as working: ' + JSON.stringify(released))
  assert.equal(released.currentTaskId, null, 'the row stayed leased to the task its dead child held')
  assert.equal(released.sessionId, CHILD, 'the recorded session must stay for the same-task continuation')
})

test('the first board read of a process releases the stale row too, and the second read writes nothing', () => {
  const { dir, service, row, boardPath } = harness({ roster: [] })
  service.list(dir, { chatId: 'chat-1' })
  assert.equal(row().status, 'sleeping', 'the load-time sweep left the stale row active')
  const afterFirst = readFileSync(boardPath, 'utf8')
  service.list(dir, { chatId: 'chat-1' })
  assert.equal(readFileSync(boardPath, 'utf8'), afterFirst, 'the sweep ran a second time in the same process')
})

test('a role row whose child the runtime still runs is left exactly as it was', () => {
  const { dir, service, row } = harness({ roster: [{ id: CHILD, status: 'running' }] })
  service.list(dir, { chatId: 'chat-1' })
  const kept = row()
  assert.equal(kept.status, 'active', 'a running child was released by a read: ' + JSON.stringify(kept))
  assert.equal(kept.currentTaskId, 'task-dead')
})

test('without the runtime there is no proof, so no row is released', () => {
  const { dir, service, row } = harness({ withAgents: false })
  service.list(dir, { chatId: 'chat-1' })
  const kept = row()
  assert.equal(kept.status, 'active', 'a load without the agents service invented a liveness answer: ' + JSON.stringify(kept))
  assert.equal(kept.currentTaskId, 'task-dead')
})
