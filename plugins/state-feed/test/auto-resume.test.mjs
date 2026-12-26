/*
PROOF: state-feed wakes a chat's root session once per boot about unclosed tasks with no
  running worker, reusing the root followup/steer path.
Behavior: at application readiness (and when a root session is created) the feed reads the
  chat's taskboard rows, and for each chat with at least one unclosed task whose linked child
  sessions are neither running nor completed-to-review, it sends ONE notice to that chat's root
  session. The notice names every waiting task id and title and tells the root to continue
  them; an idle root gets followup, a running root gets steer. After the notice, each interrupted
  executor session that is still available receives a continue message; one whose session is
  unavailable leaves its task active and is named in the root notice.
Fails when: a dead worker's active task leaves the root asleep after a reload, a second trigger
  sends a duplicate notice, a running child or a closed task or an empty board still produces a
  notice, a busy root gets followup instead of steer, the notice omits ids/titles/continue, an
  available executor gets no continue message, or an unavailable executor loses its task row.
Production path: plugins/state-feed/index.mjs (apply) with lib/auto-resume.mjs
  (watchAutoResume, isWaitingTask, waitingTasksMessage) and the taskboard service list(cwd,
  {chatId}); the notice reaches root.followup/steer and the executor gets followup as in
  lib/child-stopped.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.mjs'

const rootAgent = (seen, status = 'idle') => ({
  id: 'session-root-1',
  status,
  session: { id: 'session-root-1', header: { cwd: '/tmp/state-feed', delegationDepth: 0 } },
  followup(message) { seen.followup.push(message) },
  steer(message) { seen.steer.push(message) },
  inject(message) { seen.inject.push(message) },
})

const child = (over = {}) => ({
  sessionId: 'child-1', status: 'sleeping', stopReason: null, returnedMessage: false, running: false, ...over,
})

const task = (over = {}) => ({
  id: 'task-1',
  title: 'Waiting task',
  status: 'active',
  chatId: 'session-root-1',
  owner: 'BACKEND',
  childSessionIds: ['child-1'],
  children: [child()],
  runningChildSessionIds: [],
  ...over,
})

const host = ({ root, tasks, others = [] }) => {
  const ready = []
  const handlers = { 'agent/created': [], 'agent/pre-step': [], 'session/event': [] }
  const asked = []
  const ctx = {
    on(event, handler) { if (handlers[event] !== undefined) handlers[event].push(handler) },
    get(name) {
      if (name === 'agents') {
        return { list: () => [root], get: (id) => (id === root.id ? root : others.find((entry) => entry.id === id)) }
      }
      if (name === 'taskboard') {
        return {
          list(cwd, options = {}) {
            asked.push({ cwd, ...options })
            return tasks.filter((entry) => options.chatId === undefined || entry.chatId === options.chatId)
          },
        }
      }
      if (name === 'appReady') return { onReady(callback) { ready.push(callback) } }
      return undefined
    },
    logger: { warn() {} },
  }
  return { ctx, ready, handlers, asked }
}

const boot = (env) => { for (const callback of env.ready) callback() }

test('boot sends one followup to the root naming every waiting task, and a second trigger sends none', () => {
  const seen = { followup: [], steer: [], inject: [] }
  const root = rootAgent(seen)
  const env = host({
    root,
    tasks: [
      task({ id: 'task-324', title: 'UX/UI round' }),
      task({ id: 'task-326', title: 'DEVOPS release', childSessionIds: ['child-2'], children: [child({ sessionId: 'child-2' })] }),
    ],
  })
  apply(env.ctx)
  boot(env)
  assert.equal(seen.followup.length, 1)
  assert.equal(seen.steer.length, 0)
  assert.equal(seen.inject.length, 0)
  const notice = seen.followup[0]
  assert.equal(notice.role, 'user')
  assert.equal(notice.source.kind, 'state-feed')
  assert.equal(notice.source.form, 'notice')
  assert.ok(notice.source.summary.length <= 120)
  const text = notice.content[0].text
  assert.match(text, /task-324/)
  assert.match(text, /UX\/UI round/)
  assert.match(text, /task-326/)
  assert.match(text, /DEVOPS release/)
  assert.match(text, /Continue them/)
  boot(env)
  assert.equal(seen.followup.length, 1)
  assert.equal(seen.steer.length, 0)
})

test('a running child, an empty board and a closed task send no notice', () => {
  const running = { followup: [], steer: [], inject: [] }
  const runningEnv = host({
    root: rootAgent(running),
    tasks: [task({ children: [child({ running: true })], runningChildSessionIds: ['child-1'] })],
  })
  apply(runningEnv.ctx)
  boot(runningEnv)
  assert.equal(running.followup.length, 0)
  assert.equal(running.steer.length, 0)

  const runtime = { followup: [], steer: [], inject: [] }
  const runtimeEnv = host({
    root: rootAgent(runtime),
    tasks: [task()],
    others: [{ id: 'child-1', status: 'running', session: { id: 'child-1', header: { origin: 'subagent', delegationDepth: 1 } } }],
  })
  apply(runtimeEnv.ctx)
  boot(runtimeEnv)
  assert.equal(runtime.followup.length, 0)
  assert.equal(runtime.steer.length, 0)

  const empty = { followup: [], steer: [], inject: [] }
  const emptyEnv = host({ root: rootAgent(empty), tasks: [] })
  apply(emptyEnv.ctx)
  boot(emptyEnv)
  assert.equal(empty.followup.length, 0)
  assert.equal(empty.steer.length, 0)

  const closed = { followup: [], steer: [], inject: [] }
  const closedEnv = host({
    root: rootAgent(closed),
    tasks: [
      task({ id: 'task-done', status: 'done' }),
      task({ id: 'task-cancelled', status: 'cancelled' }),
    ],
  })
  apply(closedEnv.ctx)
  boot(closedEnv)
  assert.equal(closed.followup.length, 0)
  assert.equal(closed.steer.length, 0)
})

test('a busy root receives the notice by steer instead of followup', () => {
  const seen = { followup: [], steer: [], inject: [] }
  const env = host({ root: rootAgent(seen, 'running'), tasks: [task({ id: 'task-busy', title: 'Busy work' })] })
  apply(env.ctx)
  boot(env)
  assert.equal(seen.followup.length, 0)
  assert.equal(seen.steer.length, 1)
  assert.match(seen.steer[0].content[0].text, /task-busy/)
  assert.match(seen.steer[0].content[0].text, /Busy work/)
  assert.match(seen.steer[0].content[0].text, /Continue them/)
})

test('interrupted executors get the continue message; an unavailable session keeps its task active and named', () => {
  const seen = { followup: [], steer: [], inject: [] }
  const continued = { followup: [], steer: [], inject: [] }
  const executor = {
    id: 'child-1',
    status: 'sleeping',
    session: { id: 'child-1', header: { origin: 'subagent', delegationDepth: 1 } },
    followup(message) { continued.followup.push(message) },
    steer(message) { continued.steer.push(message) },
    inject(message) { continued.inject.push(message) },
  }
  const tasks = [
    task({ id: 'task-live', title: 'Interrupted work', childSessionIds: ['child-1'], children: [child({ sessionId: 'child-1' })] }),
    task({ id: 'task-gone', title: 'Orphan work', childSessionIds: ['child-gone'], children: [child({ sessionId: 'child-gone' })] }),
  ]
  const env = host({ root: rootAgent(seen), tasks, others: [executor] })
  apply(env.ctx)
  boot(env)
  assert.equal(seen.followup.length, 1)
  const notice = seen.followup[0].content[0].text
  assert.match(notice, /task-live/)
  assert.match(notice, /task-gone/)
  assert.match(notice, /executor session unavailable: child-gone/)
  assert.equal(continued.followup.length, 1)
  assert.equal(continued.steer.length, 0)
  assert.match(continued.followup[0].content[0].text, /продолжить/)
  assert.match(continued.followup[0].content[0].text, /task-live/)
  assert.equal(tasks.find((entry) => entry.id === 'task-gone').status, 'active', 'an unavailable session leaves the task active')
  boot(env)
  assert.equal(seen.followup.length, 1, 'a second boot sends no duplicate notice')
  assert.equal(continued.followup.length, 1, 'a second boot sends no duplicate continue message')
})
