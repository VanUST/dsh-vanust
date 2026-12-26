/*
CASE R-H52 (ARCH-H-23): a disappeared executor gets a final state, and reconcile runs on a trigger.
Inputs: taskboard service over a disposable workspace; a linked child session whose runtime liveness flips
from alive to gone after the load pass.
Oracle (REQ-108 AC-1..AC-3): the task is not left active without explanation; after the runtime proves
the child gone, a later read (trigger) moves the task to blocked with a reason naming the session id.
Fails when: the task stays active, the reason omits the session, or reconcile only ran at load time.
*/
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/taskboard/taskboard.mjs'

const HUMAN = { what: 'проверка исчезнувшего исполнителя', why: 'нужна задача без исполнителя', status: 'открыто', fromYou: 'ничего' }
const cwd = mkdtempSync(join(tmpdir(), 'h13-r52-'))
let liveness = 'alive'
const logger = { warn() {}, info() {}, error() {} }
const service = createService({ file: '.dsh/taskboard.json' }, logger, {
  rootOf: () => 'chat-1',
  childLiveness: (id) => (id === 'S-VANISHED' ? liveness : 'alive'),
})
const created = service.create(cwd, { human: HUMAN, title: 'Исчезнувший исполнитель', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
const id = created.id
const linked = service.linkChild(cwd, { id, sessionId: 'S-VANISHED', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' })
assert.equal(linked?.ok, true, 'the child session is linked to the task')

// The load pass runs on the first read while the runtime still holds the child.
const loaded = service.get(cwd, id)
assert.equal(loaded.status, 'active', 'the task is active while its child is alive')

// The runtime now proves the child gone; a later read is the trigger, not a new process.
liveness = 'gone'
service.list(cwd, { chatId: 'chat-1' })
const after = service.get(cwd, id)

// AC-1: blocked with a reason and the session id.
assert.equal(after.status, 'blocked', 'AC-1: a vanished child without a returned message blocks the task: ' + JSON.stringify({ status: after.status, reason: after.reason }))
assert.ok(typeof after.reason === 'string' && after.reason.includes('S-VANISHED'), 'AC-1: the reason names the lost session id: ' + after.reason)
assert.match(after.reason, /vanished|without a returned message/i, 'AC-1: the reason says the child vanished without a returned message: ' + after.reason)

// AC-2: reconcile happened on the read after the load pass, in the same service instance.
assert.equal(after.children?.find((c) => c.sessionId === 'S-VANISHED')?.status, 'sleeping', 'AC-2: the trigger read settled the child row')
const timeline = Array.isArray(after.timeline) ? after.timeline : []
assert.ok(timeline.some((entry) => entry?.kind === 'reconciled'), 'AC-2: the trigger read recorded a reconciled event')

// AC-3: never active without explanation.
assert.notEqual(after.status, 'active', 'AC-3: a task whose executor vanished does not stay active')
assert.ok(typeof after.reason === 'string' && after.reason.trim() !== '', 'AC-3: the final state carries an explanation')

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'R-H52', status: after.status, reason: after.reason, child: 'S-VANISHED' }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'R-H52: reconcile on trigger read blocked the task and named the vanished session',
  }))
}
