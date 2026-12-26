/*
PROOF: a child's run on a task is the run that is starting, and the board says working or waiting
Behavior: `linkChild` refreshes `children[].startedAt` on every link, so a role session reused for a
  later turn on the same task starts a NEW run instead of reporting the first one's age (OV-4: the
  row read "6 hours" on work that had just begun). The `runs` read reports a live child as
  `working` with that start, and a child that ended on a task in review as `waiting` with its
  endedAt; a task that is not in review reports no run.
Fails when: a re-link keeps the first startedAt, the board exposes no run, or a settled child on an
  active task is reported as waiting for acceptance.
Production path: scripts/ledger/taskboard/service.mjs (linkChild, childEnded, runs) behind the
  `/taskboard` command the State panel calls.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('the board reports the run: working with the link time, waiting after the child ends', async () => {
  const { createService } = await import('../../../scripts/ledger/taskboard/service.mjs')
  const cwd = await mkdtemp(join(tmpdir(), 'task-run-'))
  const service = createService({ file: '.dsh/taskboard.json' }, { warn() {}, info() {}, error() {} }, {
    rootOf: () => 'chat-1',
    liveSession: (id) => id === 'S1',
    interrupt: () => {},
  })
  const created = service.create(cwd, { human: { what: 'w', why: 'y', status: 's', fromYou: 'n' }, title: 'Run', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  assert.equal(service.linkChild(cwd, { id: created.id, sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' })?.ok, true)
  const working = service.runs(cwd)
  assert.equal(working.ok, true)
  assert.equal(working.runs.S1.state, 'working')
  assert.match(working.runs.S1.startedAt, /^\d{4}-\d{2}-\d{2}T/)
  service.childEnded('S1', { stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'done' }] })
  const waiting = service.runs(cwd)
  assert.equal(waiting.runs.S1.state, 'waiting', JSON.stringify(waiting))
  assert.match(waiting.runs.S1.endedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(service.get(cwd, created.id).status, 'review')
})

test('a re-linked role session starts a new run on the task', async () => {
  const { createService } = await import('../../../scripts/ledger/taskboard/service.mjs')
  const cwd = await mkdtemp(join(tmpdir(), 'task-relink-'))
  const service = createService({ file: '.dsh/taskboard.json' }, { warn() {}, info() {}, error() {} }, {
    rootOf: () => 'chat-1',
    liveSession: () => true,
    interrupt: () => {},
  })
  const created = service.create(cwd, { human: { what: 'w', why: 'y', status: 's', fromYou: 'n' }, title: 'Relink', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  const link = { id: created.id, sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' }
  service.linkChild(cwd, link)
  const firstRun = service.get(cwd, created.id).children[0].startedAt
  // The same role session comes back to the SAME task later (a follow-up turn): the link is a new
  // run, so its start must move. The clock has millisecond precision; 20 ms makes the two links
  // two runs, not one.
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(service.linkChild(cwd, link)?.ok, true)
  const after = service.get(cwd, created.id)
  assert.notEqual(after.children[0].startedAt, firstRun, 'a re-link kept the first run start')
  assert.equal(Date.parse(after.children[0].startedAt) > Date.parse(firstRun), true, 'the run must start at the re-link')
  assert.equal(after.children[0].endedAt, null)
})
