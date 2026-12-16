/*
PROOF: a task reaches review only after its child ended normally with a returned message
Behavior: childEnded moves an active task to review only when subagent/end reports stopReason
  "completed" AND lastAssistantMessage carries non-empty text. A normal end without a message
  stays active; a stop by hand (interrupted/aborted/cancelled) stays active even with earlier
  text; a hard failure (error/timeout/failed) still blocks. reconcile() leaves an active row
  active when its child vanished without a recorded completion message, recording that on the
  child row as returnedMessage: false.
Fails when: a normal end without a message, a manual interrupt, or a vanished child after a
  reload moves the task to review or blocked; or a failure stops blocking; or the child row
  does not record whether a message was returned.
Production path: plugins/taskboard/taskboard.mjs (childEnded, reconcile, linkChild) over
  plugins/taskboard/lib/service-lifecycle.mjs and plugins/taskboard/lib/maintenance.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

async function mount(hooks = {}) {
  const { createService } = await import('../taskboard.mjs')
  const cwd = await mkdtemp(join(tmpdir(), 'taskboard-child-end-'))
  const service = createService({ file: '.dsh/taskboard.json' }, { warn() {}, info() {}, error() {} }, {
    rootOf: () => 'chat-1',
    liveSession: (id) => id === 'S1',
    interrupt: () => {},
    ...hooks,
  })
  const created = service.create(cwd, { human: { what: 'w', why: 'y', status: 's', fromYou: 'n' }, title: 'Child end rule', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  assert.equal(service.linkChild(cwd, { id: created.id, sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' })?.ok, true)
  return { cwd, service, id: created.id }
}

test('normal end with a returned message moves the task to review', async () => {
  const { cwd, service, id } = await mount()
  service.childEnded('S1', { stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'work is done' }] })
  const task = service.get(cwd, id)
  assert.equal(task.status, 'review')
  assert.equal(task.children[0].returnedMessage, true)
})

test('normal end without a returned message leaves the task active', async () => {
  for (const lastAssistantMessage of [undefined, [], [{ type: 'text', text: '   ' }]]) {
    const { cwd, service, id } = await mount()
    service.childEnded('S1', { stopReason: 'completed', ...(lastAssistantMessage === undefined ? {} : { lastAssistantMessage }) })
    const task = service.get(cwd, id)
    assert.equal(task.status, 'active', JSON.stringify(lastAssistantMessage))
    assert.equal(task.children[0].returnedMessage, false)
  }
})

test('a child stopped by hand leaves the task active for interrupted, aborted and cancelled', async () => {
  for (const stopReason of ['interrupted', 'aborted', 'cancelled']) {
    const { cwd, service, id } = await mount()
    service.childEnded('S1', { stopReason, lastAssistantMessage: [{ type: 'text', text: 'partial' }] })
    const task = service.get(cwd, id)
    assert.equal(task.status, 'active', stopReason)
    assert.equal(task.children[0].stopReason, stopReason)
    assert.equal(task.reason, undefined, stopReason)
  }
})

test('a hard failure blocks the task for error, timeout and failed', async () => {
  for (const stopReason of ['error', 'timeout', 'failed']) {
    const { cwd, service, id } = await mount()
    service.childEnded('S1', { stopReason, lastAssistantMessage: [{ type: 'text', text: 'partial' }] })
    const task = service.get(cwd, id)
    assert.equal(task.status, 'blocked', stopReason)
    assert.match(String(task.reason), new RegExp(stopReason))
  }
})

test('a vanished child after reload leaves the task active and records the absent message', async () => {
  const { cwd, service, id } = await mount({ childLiveness: () => 'gone' })
  const result = service.reconcile(cwd)
  assert.equal(result?.ok, true, JSON.stringify(result))
  const task = service.get(cwd, id)
  assert.equal(task.status, 'active')
  assert.equal(task.children[0].status, 'sleeping')
  assert.equal(task.children[0].returnedMessage, false)
})
