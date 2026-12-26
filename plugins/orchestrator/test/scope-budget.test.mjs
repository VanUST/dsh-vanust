/*
PROOF: the brief and the review target carry a task's scope budget and measured scopeUsage, and the economy review accepts a closed task only with excess.
Behavior: contractBlock/renderBrief render a Scope budget block (expectedFiles, expectedNetLines) when present and nothing when absent; reviewTargetBlock shows the expected budget and measured net/files/excess; delegate_review with economy:true accepts 1 id including a done task with result.scopeUsage.excess true, while a done task without excess and a normal review are refused.
Fails when: a budgeted task loses its files or line range in the brief, a review block hides the measured fact, an excess-closed task is refused in the economy pass, or a task without excess is accepted.
Production path: plugins/orchestrator/lib/orch-brief.mjs, orch-scope-budget.mjs, orch-apply-review.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contractBlock, renderBrief, reviewTargetBlock } from '../orchestrator.mjs'
import { createReviewTool } from '../lib/orch-apply-review.mjs'

const task = (overrides = {}) => ({
  id: 'task-1',
  title: 'The budget',
  role: 'BACKEND',
  objective: 'add the field',
  scope: ['plugins/a.mjs'],
  nonScope: ['plugins/b.mjs'],
  acceptance: [{ text: 'the field is returned' }],
  verification: 'proof',
  criteria: [{ id: 'AC-1', text: 'the field is present' }],
  constraints: ['no new dependency'],
  ...overrides,
})

test('a brief carries the scope budget, and a row without one is unchanged', () => {
  const budgeted = task({ expectedFiles: ['plugins/a.mjs', 'plugins/a.test.mjs'], expectedNetLines: { min: 0, max: 40 } })
  const block = contractBlock(budgeted)
  assert.match(block, /Scope budget/)
  assert.match(block, /expected files: plugins\/a\.mjs, plugins\/a\.test\.mjs/)
  assert.match(block, /expected net lines: 0\.\.40/)
  assert.match(renderBrief(budgeted, { role: 'BACKEND' }), /Scope budget/)
  assert.doesNotMatch(contractBlock(task()), /Scope budget/)
  assert.doesNotMatch(renderBrief(task(), { role: 'BACKEND' }), /Scope budget/)
})

test('the review target shows the declared budget and the measured fact', () => {
  const budgeted = task({
    expectedFiles: ['plugins/a.mjs'],
    expectedNetLines: { min: 0, max: 40 },
    result: {
      summary: 'edited the field',
      evidence: ['node --test'],
      scopeUsage: { measured: true, added: 60, deleted: 5, net: 55, churn: 65, files: ['plugins/a.mjs', 'plugins/b.mjs'], unexpected: ['plugins/b.mjs'], missing: [], excess: true },
    },
  })
  const block = reviewTargetBlock(budgeted)
  assert.match(block, /Scope budget/)
  assert.match(block, /expected files: plugins\/a\.mjs/)
  assert.match(block, /expected net lines: 0\.\.40/)
  assert.match(block, /measured: net 55 lines, files plugins\/a\.mjs, plugins\/b\.mjs, excess: true/)
})

function harness(rows) {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const calls = []
  const taskboard = {
    get: (_cwd, id) => byId.get(id),
    list: () => [],
    update: (_cwd, input) => ({ ok: true, task: { id: input.id } }),
  }
  const roleModel = { primaryRouteFor: (role) => (role === 'architect' ? { provider: 'codex', model: 'architect-route' } : undefined) }
  const ctx = { get: (name) => (name === 'taskboard' ? taskboard : name === 'roleModel' ? roleModel : undefined) }
  const definition = { execute: async (input) => { calls.push(input); return { ok: true, task: { id: 'review-1' } } } }
  const { reviewTool } = createReviewTool({ ctx, definition, blockOf: (row) => row.id })
  return { reviewTool, calls }
}

const exec = { agent: { session: { header: { cwd: process.cwd() } } } }

test('a normal batch review also asks for the architect', async () => {
  const { reviewTool, calls } = harness([{ id: 'task-1', status: 'review' }, { id: 'task-2', status: 'review' }])
  const result = await reviewTool.execute({ taskIds: ['task-1', 'task-2'] }, exec)
  assert.equal(result.ok, true)
  assert.equal(calls[0].role, 'ARCHITECT')
  assert.equal(calls[0].preset, 'architect')
  assert.equal(calls[0].changeClass, 'L0')
})

test('economy review accepts a closed task only with excess', async () => {
  const withExcess = { id: 'task-1', status: 'done', result: { scopeUsage: { excess: true } } }
  const withoutExcess = { id: 'task-2', status: 'done', result: { scopeUsage: { excess: false } } }
  const inReview = { id: 'task-3', status: 'review' }
  const { reviewTool, calls } = harness([withExcess, withoutExcess, inReview])
  const result = await reviewTool.execute({ taskIds: ['task-1'], economy: true }, exec)
  assert.equal(result.ok, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].role, 'ARCHITECT')
  assert.equal(calls[0].preset, 'architect')
  assert.equal(calls[0].changeClass, 'L0')
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-2'], economy: true }, exec), /not ready: task-2 \(done\)/)
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-1', 'task-3'] }, exec), /not ready: task-1 \(done\)/)
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-3'] }, exec), /pass 2-8 task ids/)
})
