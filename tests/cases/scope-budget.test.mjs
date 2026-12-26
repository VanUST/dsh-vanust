/*
PROOF: acceptance case R-SCOPEBUDGET (measurement half) - the close measures the scope budget
Behavior: drives the taskboard service (apply -> service.close) over a temp git repo and asserts,
  from the requirement: a budgeted task within limits closes with scopeUsage measured and excess
  false; a task whose net lines exceed expectedNetLines.max still closes (not blocked) and the
  reply carries economyReview:true and delegate_review(ids, economy:true); a changed file outside
  expectedFiles marks excess; a task without baseCommit records measured:false and no excess; a
  task without a budget behaves as before (no scopeUsage).
Fails when: the close does not measure the diff, blocks on excess, misses an unexpected file,
  reports measured for a missing baseCommit, or adds scopeUsage to a task without a budget.
Production path: scripts/ledger/taskboard/lib/budget.mjs
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../scripts/ledger/taskboard/service.mjs'
const AT = '2026-01-05T00:00:00.000Z'
const row = (id, overrides = {}) => ({
  id, revision: 1, title: id, status: 'review', verification: 'proof', priority: 'normal',
  chatId: 'chat-1', parentSessionId: 'sess-1', result: { summary: 'done', evidence: ['proof'] },
  caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT, ...overrides,
})

function harness(dir, rows = []) {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  if (rows.length > 0) writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  return registry.get('taskboard')
}

function repo(initial, after) {
  const dir = mkdtempSync(join(tmpdir(), 'accept-budget-'))
  const write = (path, text) => {
    mkdirSync(join(dir, path.split('/').slice(0, -1).join('/')), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  for (const [path, text] of Object.entries(initial)) write(path, text)
  const git = (...args) => execFileSync('git', ['-c', 'user.email=probe@example.com', '-c', 'user.name=Probe', ...args], { cwd: dir, encoding: 'utf8' })
  git('init', '-q')
  git('add', '-A')
  git('commit', '-qm', 'base')
  const base = git('rev-parse', 'HEAD').trim()
  for (const [path, text] of Object.entries(after)) write(path, text)
  return { dir, base }
}

const closeOf = (service, dir, id) => service.close(dir, { id, chatId: 'chat-1', parentSessionId: 'sess-1' })
const metrics = {}

// 1. within budget: measured, excess false, no economy review
{
  const { dir, base } = repo({ 'plugins/a.mjs': 'l1\nl2\nl3\n' }, { 'plugins/a.mjs': 'l1\nl2\nl3\nl4\n' })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 5 }, baseCommit: base })])
  const closed = closeOf(service, dir, 'task-1')
  assert.equal(closed.ok, true, JSON.stringify(closed))
  const usage = closed.task.result.scopeUsage
  assert.equal(usage.measured, true, 'a budgeted task with a baseCommit is measured')
  assert.equal(usage.excess, false, 'a task within the budget is not excess')
  assert.equal(usage.net, 1, 'net lines are measured from the diff')
  assert.deepEqual(usage.files, ['plugins/a.mjs'], 'the measured files are printed')
  assert.equal(closed.economyReview, undefined, 'no economy review within budget')
  assert.equal(closed.call, undefined, 'no review call within budget')
  metrics.within_ok = 1
}

// 2. excess net lines: close is NOT blocked, reply carries economyReview and the review call
{
  const lines = Array.from({ length: 10 }, (_, i) => 'line' + i).join('\n') + '\n'
  const { dir, base } = repo({ 'plugins/a.mjs': 'line0\n' }, { 'plugins/a.mjs': lines })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 2 }, baseCommit: base })])
  const closed = closeOf(service, dir, 'task-1')
  assert.equal(closed.ok, true, 'excess must not block the close: ' + JSON.stringify(closed))
  assert.equal(closed.task.status, 'done', 'the task is closed despite excess')
  assert.equal(closed.economyReview, true, 'the reply carries economyReview:true')
  assert.equal(closed.call, 'delegate_review(ids, economy:true)', 'the excess routes to the economy review')
  assert.equal(closed.task.result.scopeUsage.excess, true, 'scopeUsage marks excess')
  assert.equal(closed.task.result.scopeUsage.net, 9, 'net lines exceed the budget')
  metrics.excess_ok = 1
}

// 3. a changed file outside expectedFiles marks excess
{
  const { dir, base } = repo({ 'plugins/a.mjs': 'a1\n', 'plugins/b.mjs': 'b1\n' }, { 'plugins/a.mjs': 'a2\n', 'plugins/b.mjs': 'b2\n' })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs', 'plugins/b.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 10 }, baseCommit: base })])
  const closed = closeOf(service, dir, 'task-1')
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, true, 'an unexpected changed file routes to the economy review')
  assert.deepEqual(closed.task.result.scopeUsage.unexpected, ['plugins/b.mjs'], 'the unexpected file is named')
  assert.equal(closed.task.result.scopeUsage.excess, true, 'scopeUsage marks excess')
  metrics.unexpected_ok = 1
}

// 4. no baseCommit: measured false, no excess, no economy review
{
  const dir = mkdtempSync(join(tmpdir(), 'accept-budget-'))
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 1 } })])
  const closed = closeOf(service, dir, 'task-1')
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.result.scopeUsage.measured, false, 'without baseCommit the budget is not measured')
  assert.equal(closed.task.result.scopeUsage.excess, false, 'not measured is not excess')
  assert.equal(closed.economyReview, undefined, 'no economy review without a baseCommit')
  metrics.nobase_ok = 1
}

// 5. old task without a budget: no scopeUsage, close behaves as before
{
  const { dir, base } = repo({ 'plugins/a.mjs': 'a1\n' }, { 'plugins/a.mjs': 'a2\n' })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], baseCommit: base })])
  const closed = closeOf(service, dir, 'task-1')
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, undefined, 'no budget means no economy review')
  assert.equal(closed.task.result.scopeUsage, undefined, 'no budget means no scopeUsage')
  metrics.old_ok = 1
}

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-SCOPEBUDGET: measured at close, excess routes to the economy review without blocking', () => {
  for (const name of ['within_ok', 'excess_ok', 'unexpected_ok', 'nobase_ok', 'old_ok']) assert.equal(metrics[name], 1, name + ' did not hold')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
