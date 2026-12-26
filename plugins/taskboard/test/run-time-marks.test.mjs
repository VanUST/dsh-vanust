/*
PROOF: a run carries two ages: the start of this run on the task and the creation of the session
Behavior: the taskboard's `runs` read reports, per reported child, `startedAt` (when the session
  was linked to THIS task, i.e. the start of the current run) and `sessionStartedAt` (when the
  SESSION was created, read from the runtime header at the link), keeping `state`, `task` and
  `endedAt`. A re-link starts a new run but does not rewrite the session's creation. The state
  core's `sessionList` keeps `createdAt`, so the TASK the mirror writes carries the session's
  own start as well as the link.
Fails when: a reused role session reports only the link age (the session's age is lost), a
  re-link rewrites the session's creation, or the core drops `createdAt` from a session entry.
Production path: plugins/taskboard/taskboard.mjs (linkChild, childEnded, runs, the plugin's
  `sessionStartedAt` hook over the agents service) behind the /taskboard command the panel
  calls; plugins/taskboard/mirror.mjs and plugins/project-state/lib/core.mjs (sessionList).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService, sessionList } from '../../project-state/lib/core.mjs'
import { mirrorTask } from '../mirror.mjs'
import { apply } from '../taskboard.mjs'

const HUMAN = { what: 'проверка поведения', why: 'нужны обе отметки', status: 'проверено', fromYou: 'ничего' }
const ISO = /^\d{4}-\d{2}-\d{2}T/

/** Mount the plugin the way the host does, with a runtime that holds one child session. */
async function mount(cwd, sessionCreatedAt) {
  const registry = new Map()
  const tools = new Map()
  let command
  const root = { id: 'root-1', session: { header: { id: 'root-1', cwd } } }
  const child = { id: 'S1', status: 'running', session: { header: { id: 'S1', cwd, parentSession: 'root-1', createdAt: sessionCreatedAt } } }
  const ctx = {
    logger: { info() {}, warn() {} },
    provide(name, service) { registry.set(name, service); return service },
    get(name) {
      if (name === 'agents') return { get: (id) => (id === 'S1' ? child : id === 'root-1' ? root : undefined), list: () => [root, child] }
      return registry.get(name)
    },
    on() { return () => {} },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register(definition) { command = definition; return () => {} } },
  }
  await mkdir(join(cwd, '.dsh'), { recursive: true })
  await writeFile(join(cwd, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  apply(ctx, { file: join(cwd, '.dsh', 'taskboard.json'), linksFile: join(cwd, '.dsh', 'links.json'), lockWaitMs: 1000, maxRows: 0 })
  return { service: registry.get('taskboard'), command, root }
}

test('the runs read reports the run start on the task and the creation of the session', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'taskboard-marks-'))
  const sessionCreatedAt = new Date(Date.now() - 22 * 60_000).toISOString()
  const { service, command, root } = await mount(cwd, Date.parse(sessionCreatedAt))
  const created = service.create(cwd, { human: HUMAN, title: 'Both marks', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  const link = { id: created.id, sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' }
  assert.equal(service.linkChild(cwd, link)?.ok, true)

  const read = async () => {
    const answer = await command.handler({ rawInput: JSON.stringify({ op: 'runs' }), agent: root })
    assert.equal(answer.kind, 'success', JSON.stringify(answer))
    return JSON.parse(answer.text).runs.S1
  }

  const working = await read()
  assert.equal(working.state, 'working')
  assert.equal(working.task, created.id)
  assert.equal(working.sessionStartedAt, sessionCreatedAt, 'the session creation is missing from the run')
  assert.match(working.startedAt, ISO)
  assert.notEqual(working.startedAt, working.sessionStartedAt, 'the run start and the session start collapsed into one')

  // A RE-LINK IS A NEW RUN ON THE SAME SESSION: the link time moves, the session's creation
  // does not. This is the owner's case: "working 12 min" beside a session created 22 min ago.
  const firstRun = working.startedAt
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(service.linkChild(cwd, link)?.ok, true)
  const relinked = await read()
  assert.equal(relinked.sessionStartedAt, sessionCreatedAt, 'a re-link rewrote the session creation')
  assert.notEqual(relinked.startedAt, firstRun, 'a re-link did not start a new run')

  service.childEnded('S1', { stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'done' }] })
  const waiting = await read()
  assert.equal(waiting.state, 'waiting')
  assert.equal(waiting.sessionStartedAt, sessionCreatedAt)
  assert.match(waiting.endedAt, ISO)
  assert.match(waiting.startedAt, ISO)
})

test('the state core keeps the session creation time from the board child to the TASK', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'taskboard-marks-core-'))
  const sessionCreatedAt = '2026-12-10T10:00:00.000Z'
  const core = createStateService({ cwd })
  const mirrored = await mirrorTask(core, {
    cwd,
    task: {
      id: 'task-marks-1',
      title: 'Both marks',
      status: 'active',
      reqId: 'REQ-1',
      childSessionIds: ['S1'],
      children: [{ sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', status: 'active', startedAt: '2026-12-10T12:12:00.000Z', sessionStartedAt: sessionCreatedAt }],
    },
  })
  assert.equal(mirrored.ok, true, JSON.stringify(mirrored))
  const stored = await core.get(mirrored.taskId)
  assert.equal(stored.frontmatter.sessions[0].createdAt, sessionCreatedAt, 'the TASK lost the session creation')
  assert.equal(stored.frontmatter.sessions[0].label, 'BACKEND', 'an existing session reader lost its field')
  // The runtime header carries epoch ms; the core records the same fact as the ISO string.
  assert.equal(sessionList([{ sessionId: 'S2', createdAt: Date.parse(sessionCreatedAt) }])[0].createdAt, sessionCreatedAt)
})
