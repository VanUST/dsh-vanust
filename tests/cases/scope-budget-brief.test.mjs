/*
PROOF: acceptance case R-SCOPEBUDGET (brief + economy review half) - the brief names the budget and excess routes to economy review
Behaviour: drives the orchestrator's own brief and review tool (contractBlock, renderBrief,
  reviewTargetBlock, createReviewTool) and asserts from the requirement: a budgeted task prints a
  Scope budget block (expected files and net line range) in the brief; a task without a budget has
  no such block; reviewTargetBlock shows the declared budget and the measured scopeUsage
  (net/files/excess); delegate_review economy:true accepts a done task only when
  result.scopeUsage.excess === true, refuses a done task without excess and a done task in a
  normal review; a review-status task behaves as before (2-8 ids).
Fails when: the brief loses the budget, a budgetless brief gains the block, the review block hides
  the measured fact, an economy review accepts a task without excess or refuses an excess one, or
  the normal review rules change.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { contractBlock, renderBrief, reviewTargetBlock } from '../../plugins/orchestrator/orchestrator.mjs'
import { createReviewTool } from '../../plugins/orchestrator/lib/orch-apply-review.mjs'

const task = (overrides = {}) => ({
  id: 'task-1', title: 'The budget', role: 'BACKEND', objective: 'add the field',
  scope: ['plugins/a.mjs'], nonScope: ['plugins/b.mjs'], acceptance: [{ text: 'the field is returned' }],
  verification: 'proof', criteria: [{ id: 'AC-1', text: 'the field is present' }], constraints: ['no new dependency'],
  ...overrides,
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
const metrics = {}

// 1. a budgeted task prints the Scope budget block with files and net range; a plain task is unchanged
{
  const budgeted = task({ expectedFiles: ['plugins/a.mjs', 'plugins/a.test.mjs'], expectedNetLines: { min: 0, max: 40 } })
  const block = contractBlock(budgeted)
  assert.match(block, /Scope budget/)
  assert.match(block, /expected files: plugins\/a\.mjs, plugins\/a\.test\.mjs/)
  assert.match(block, /expected net lines: 0\.\.40/)
  assert.match(renderBrief(budgeted, { role: 'BACKEND' }), /Scope budget/)
  metrics.brief_budget_ok = 1
  const plain = task()
  assert.doesNotMatch(contractBlock(plain), /Scope budget/)
  assert.doesNotMatch(renderBrief(plain, { role: 'BACKEND' }), /Scope budget/)
  assert.match(renderBrief(plain, { role: 'BACKEND' }), /objective|Objective|add the field/i, 'the plain brief still carries the task')
  metrics.brief_plain_ok = 1
}

// 2. the review target shows the declared budget and the measured fact
{
  const budgeted = task({
    expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 40 },
    result: {
      summary: 'edited the field', evidence: ['node --test'],
      scopeUsage: { measured: true, added: 60, deleted: 5, net: 55, churn: 65, files: ['plugins/a.mjs', 'plugins/b.mjs'], unexpected: ['plugins/b.mjs'], missing: [], excess: true },
    },
  })
  const block = reviewTargetBlock(budgeted)
  assert.match(block, /Scope budget/)
  assert.match(block, /expected files: plugins\/a\.mjs/)
  assert.match(block, /expected net lines: 0\.\.40/)
  assert.match(block, /measured: net 55 lines, files plugins\/a\.mjs, plugins\/b\.mjs, excess: true/)
  metrics.review_block_ok = 1
}

// 3. economy review accepts a closed task only with excess
{
  const withExcess = { id: 'task-1', status: 'done', result: { scopeUsage: { excess: true } } }
  const withoutExcess = { id: 'task-2', status: 'done', result: { scopeUsage: { excess: false } } }
  const { reviewTool, calls } = harness([withExcess, withoutExcess])
  const accepted = await reviewTool.execute({ taskIds: ['task-1'], economy: true }, exec)
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  assert.equal(calls.length, 1)
  metrics.economy_accept_ok = 1
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-2'], economy: true }, exec), /not ready: task-2 \(done\)/)
  metrics.economy_refuse_no_excess_ok = 1
}

// 4. a done task in a normal review is refused; a review-status task behaves as before (2-8 ids)
{
  const done = { id: 'task-1', status: 'done', result: { scopeUsage: { excess: true } } }
  const reviewA = { id: 'task-3', status: 'review' }
  const reviewB = { id: 'task-4', status: 'review' }
  const { reviewTool } = harness([done, reviewA, reviewB])
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-1', 'task-3'] }, exec), /not ready: task-1 \(done\)/)
  metrics.economy_refuse_normal_ok = 1
  await assert.rejects(() => reviewTool.execute({ taskIds: ['task-3'] }, exec), /pass 2-8 task ids/)
  const normal = await reviewTool.execute({ taskIds: ['task-3', 'task-4'] }, exec)
  assert.equal(normal.ok, true, JSON.stringify(normal))
  metrics.review_status_ok = 1
}

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-SCOPEBUDGET: brief shows the scope budget and excess routes to the economy review', () => {
  for (const name of ['brief_budget_ok', 'brief_plain_ok', 'review_block_ok', 'economy_accept_ok', 'economy_refuse_no_excess_ok', 'economy_refuse_normal_ok', 'review_status_ok']) {
    assert.equal(metrics[name], 1, name + ' did not hold')
  }
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
