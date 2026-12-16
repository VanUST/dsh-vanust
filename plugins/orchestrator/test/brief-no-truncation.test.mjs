/*
PROOF: the delegation brief renders long contract fields whole and refuses oversize contracts
Behavior: renderBrief keeps the full objective (4001), acceptance and criterion texts (501) and the
  last character of each; briefLimitRefusal refuses a contract over maxBriefChars and a task with
  more than 50 acceptance items before a task row exists (delegatePhaseB returns without calling
  taskboard.create); nothing is sliced.
Fails when: a contract field is truncated, a long brief is silently shortened, or an oversize brief
  creates a task row.
Production path: plugins/orchestrator/lib/orch-brief.mjs (renderBrief, briefLimitRefusal),
  orch-delegate-phase-b.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderBrief, briefLimitRefusal } from '../lib/orch-brief.mjs'
import { delegatePhaseB } from '../lib/orch-delegate-phase-b.mjs'

const long = (size, last) => 'y'.repeat(size - 1) + last
const task = (overrides = {}) => ({
  id: 'task-1', title: 'Long brief', role: 'BACKEND', objective: long(4001, 'O'),
  scope: ['plugins/taskboard/lib/rules.mjs'], nonScope: [], acceptance: [{ text: long(501, 'A') }],
  verification: 'proof', criteria: [{ id: 'AC-1', text: long(501, 'K') }], constraints: [long(501, 'C')],
  ...overrides,
})

test('a 4001 / 501 character contract renders whole into the brief', () => {
  const one = task()
  const brief = renderBrief(one, { role: 'BACKEND' })
  assert.ok(brief.includes(one.objective), 'objective lost its tail')
  assert.ok(brief.includes(one.acceptance[0].text), 'acceptance lost its tail')
  assert.ok(brief.includes(one.criteria[0].text), 'criterion lost its tail')
  assert.ok(brief.includes(one.constraints[0]), 'constraint lost its tail')
  for (const value of [one.objective, one.acceptance[0].text, one.criteria[0].text, one.constraints[0]]) {
    assert.equal(value.slice(0, 500), 'y'.repeat(500))
  }
})

test('an oversize or too-many-items brief is refused whole with field, size and limit', () => {
  const oversize = briefLimitRefusal(task({ objective: long(20001, 'Z') }), { role: 'BACKEND' })
  assert.equal(oversize?.ok, false)
  assert.equal(oversize?.code, 'brief_too_long')
  assert.equal(oversize?.limit, 20000)
  assert.ok(oversize?.contractChars > 20000)
  assert.match(oversize.message, /20000/)
  assert.match(oversize.message, /nothing was cut/)

  const many = briefLimitRefusal(task({ acceptance: Array.from({ length: 51 }, (_, at) => ({ text: 'check ' + at })) }), { role: 'BACKEND' })
  assert.equal(many?.ok, false)
  assert.equal(many?.code, 'brief_too_many_items')
  assert.equal(many?.field, 'acceptance')
  assert.equal(many?.size, 51)
  assert.equal(many?.limit, 50)
})

test('an oversize brief is refused before the taskboard creates a row', async () => {
  let created = 0
  const taskboard = { list: () => [], create: () => { created += 1; throw new Error('create must not run') } }
  const args = { title: 'Oversize', role: 'BACKEND', objective: long(20001, 'Z'), scope: ['plugins/a.mjs'], acceptance: ['measure the check'] }
  const refused = await delegatePhaseB({
    args, taskboard, taskCwd: '.', chatId: 'chat-1', role: 'BACKEND', preset: 'backend', maxBriefChars: 20000,
    attachId: '', legacyAttach: false, refuseScopeCollision() {}, childCwd: '.', childRoute: {}, parent: {}, knownAgent: undefined,
  })
  assert.equal(refused?.ok, false)
  assert.equal(refused?.code, 'brief_too_long')
  assert.equal(created, 0, 'no task row when the brief is refused')
  assert.equal(taskboard.list().length, 0)
})
