/*
PROOF: the task budget fields reach the row and the close measures the scope budget without blocking
Behavior: task_create/task_update accept optional expectedFiles (inside scope) and expectedNetLines
  ({min,max}); the close records scopeUsage measured from baseCommit over the task's scope and
  marks economyReview only on excess; a missing baseCommit is measured:false and a task without
  a budget gets no scopeUsage.
Fails when: expectedFiles outside scope are accepted, the budget is dropped on write, close adds
  scopeUsage to old rows or blocks on excess, or excess does not mark the reply.
Production path: scripts/ledger/taskboard/service.mjs (create, update, measureBudget, closeOne).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'
import { gitNullPath } from '../../../scripts/ledger/taskboard/lib/budget.mjs'

const AT = '2026-01-05T00:00:00.000Z'

const row = (id, overrides = {}) => ({
  id,
  revision: 1,
  title: id,
  status: 'review',
  verification: 'proof',
  priority: 'normal',
  chatId: 'chat-1',
  parentSessionId: 'sess-1',
  result: { summary: 'done', evidence: ['proof'] },
  caseIds: [],
  childSessionIds: [],
  createdAt: AT,
  updatedAt: AT,
  ...overrides,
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
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-budget-'))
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

test('task_create and task_update accept the budget fields and refuse files outside scope', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-budget-'))
  const service = harness(dir)
  const created = service.create(dir, { title: 'budgeted', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 20 } })
  assert.equal(typeof created.id, 'string', JSON.stringify(created))
  assert.deepEqual(created.expectedFiles, ['plugins/a.mjs'])
  assert.deepEqual(created.expectedNetLines, { min: 0, max: 20 })
  const stored = service.get(dir, created.id)
  assert.deepEqual(stored.expectedFiles, ['plugins/a.mjs'])
  assert.deepEqual(stored.expectedNetLines, { min: 0, max: 20 })

  const outside = service.create(dir, { title: 'outside', role: 'BACKEND', chatId: 'chat-1', scope: ['plugins/a.mjs'], expectedFiles: ['plugins/b.mjs'] })
  assert.equal(outside.ok, false, JSON.stringify(outside))
  assert.equal(outside.code, 'expected_files_outside_scope', JSON.stringify(outside))

  const invalid = service.create(dir, { title: 'invalid', role: 'BACKEND', chatId: 'chat-1', scope: ['plugins/a.mjs'], expectedNetLines: { min: 5, max: 2 } })
  assert.equal(invalid.ok, false, JSON.stringify(invalid))
  assert.equal(invalid.code, 'expected_net_lines_invalid', JSON.stringify(invalid))

  const updated = service.update(dir, { id: created.id, expectedRevision: created.revision, chatId: 'chat-1', patch: { expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 1, max: 10 } } })
  assert.equal(updated.ok, true, JSON.stringify(updated))
  assert.deepEqual(updated.task.expectedNetLines, { min: 1, max: 10 })
  const refused = service.update(dir, { id: created.id, expectedRevision: updated.task.revision, chatId: 'chat-1', patch: { expectedFiles: ['plugins/b.mjs'] } })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'expected_files_outside_scope', JSON.stringify(refused))
})

test('a close within budget records scopeUsage and does not mark economyReview', () => {
  const { dir, base } = repo({ 'plugins/a.mjs': 'line1\nline2\nline3\n' }, { 'plugins/a.mjs': 'line1\nline2\nline3\nline4\n' })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 5 }, baseCommit: base })])
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, undefined)
  assert.equal(closed.call, undefined)
  assert.deepEqual(closed.task.result.scopeUsage, { measured: true, added: 1, deleted: 0, net: 1, churn: 1, files: ['plugins/a.mjs'], unexpected: [], missing: [], excess: false })
})

test('excess net lines close ok and mark economyReview', () => {
  const lines = Array.from({ length: 10 }, (_, index) => 'line' + index).join('\n') + '\n'
  const { dir, base } = repo({ 'plugins/a.mjs': 'line0\n' }, { 'plugins/a.mjs': lines })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 2 }, baseCommit: base })])
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
  assert.equal(closed.economyReview, true, JSON.stringify(closed))
  assert.equal(closed.call, 'delegate_review(ids, economy:true)', JSON.stringify(closed))
  assert.equal(closed.task.result.scopeUsage.excess, true)
  assert.equal(closed.task.result.scopeUsage.net, 9)
})

test('a changed file outside expectedFiles is excess', () => {
  const { dir, base } = repo(
    { 'plugins/a.mjs': 'a1\n', 'plugins/b.mjs': 'b1\n' },
    { 'plugins/a.mjs': 'a2\n', 'plugins/b.mjs': 'b2\n' },
  )
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs', 'plugins/b.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 10 }, baseCommit: base })])
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, true, JSON.stringify(closed))
  assert.deepEqual(closed.task.result.scopeUsage.unexpected, ['plugins/b.mjs'])
  assert.deepEqual(closed.task.result.scopeUsage.missing, [])
  assert.equal(closed.task.result.scopeUsage.excess, true)
})

test('a task without baseCommit is measured:false and not excess', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-budget-'))
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], expectedFiles: ['plugins/a.mjs'], expectedNetLines: { min: 0, max: 1 } })])
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, undefined)
  assert.equal(closed.task.result.scopeUsage.measured, false)
  assert.equal(closed.task.result.scopeUsage.excess, false)
})

test('an old task without a budget gets no scopeUsage', () => {
  const { dir, base } = repo({ 'plugins/a.mjs': 'a1\n' }, { 'plugins/a.mjs': 'a2\n' })
  const service = harness(dir, [row('task-1', { scope: ['plugins/a.mjs'], baseCommit: base })])
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.economyReview, undefined)
  assert.equal(closed.task.result.scopeUsage, undefined)
})

test('the empty-file path for untracked numstat is NUL on win32 and /dev/null elsewhere', () => {
  assert.equal(gitNullPath('win32'), 'NUL')
  assert.equal(gitNullPath('linux'), '/dev/null')
  assert.equal(gitNullPath('darwin'), '/dev/null')
})
