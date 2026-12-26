/*
PROOF: a close rechecks the declared change class against the actual diff
Behavior: service.close on a review row with changeClass L0 and a two-file scope is refused
  class_mismatch (declared and actual reported) and the row stays review; the same row with L1 or
  L2 closes done. The classifier is the same computeChangeClass the delegation gate uses.
Fails when: a light declared class closes a heavier diff, or a matching/heavier class is refused.
Production path: scripts/ledger/taskboard/service.mjs (closeOne class_mismatch, classifyChange hook),
  scripts/ledger/orchestrator/change-class.mjs (ctx.provide changeClass).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../scripts/ledger/taskboard/service.mjs'
import { computeChangeClass } from '../../scripts/ledger/orchestrator/change-class.mjs'
import { execFileSync } from 'node:child_process'

const row = (changeClass) => ({
  id: 'task-class', revision: 1, title: 'two files', status: 'review', priority: 'normal', chatId: 'chat-1',
  role: 'BACKEND', preset: 'backend', changeClass, scope: ['src/a.js', 'src/b.js'], nonScope: [], acceptance: [{ text: 'measured' }],
  verification: 'proof', criteria: [], caseIds: [], childSessionIds: [], result: { summary: 'done', evidence: ['run'] },
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
})

function board(task) {
  const dir = mkdtempSync(join(tmpdir(), 'w2-class-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [task] }, null, 2) + '\n')
  const registry = new Map([['changeClass', { classify: (input) => computeChangeClass(input) }]])
  const ctx = {
    logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get(name) { return registry.get(name) },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

test('a declared L0 does not close a two-file diff; matching or heavier classes do', () => {
  const light = board(row('L0'))
  const refused = light.service.close(light.dir, { id: 'task-class', chatId: 'chat-1', actor: 'orchestrator', result: { summary: 'done', evidence: ['run'] } })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'class_mismatch', JSON.stringify(refused))
  assert.equal(refused.declared, 'L0')
  assert.equal(refused.actual, 'L1')
  assert.equal(light.service.get(light.dir, 'task-class').status, 'review')

  for (const declared of ['L1', 'L2']) {
    const ok = board(row(declared))
    const closed = ok.service.close(ok.dir, { id: 'task-class', chatId: 'chat-1', actor: 'orchestrator', result: { summary: 'done', evidence: ['run'] } })
    assert.equal(closed.ok, true, declared + ': ' + JSON.stringify(closed))
    assert.equal(ok.service.get(ok.dir, 'task-class').status, 'done')
  }
})

test('the close classifies the real git diff from the base commit, with its source', () => {
  const dir = mkdtempSync(join(tmpdir(), 'w2-git-'))
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['config', 'user.email', 'w2@example.com'], { cwd: dir })
  execFileSync('git', ['config', 'user.name', 'W2'], { cwd: dir })
  execFileSync('git', ['commit', '--allow-empty', '-qm', 'base'], { cwd: dir })
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim()
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const task = { ...row('L0'), baseCommit: base, scope: ['one.js'] }
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [task] }, null, 2) + '\n')
  const registry = new Map([['changeClass', { classify: (input) => computeChangeClass(input) }]])
  const ctx = { logger: { warn() {}, info() {} }, provide(n, s) { registry.set(n, s); return s }, effect(fn) { fn(); return () => {} }, on() {}, get(n) { return registry.get(n) }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  writeFileSync(join(dir, 'one.js'), '1\n')
  writeFileSync(join(dir, 'two.js'), '2\n')
  const service = registry.get('taskboard')
  const refused = service.close(dir, { id: 'task-class', chatId: 'chat-1', actor: 'orchestrator', result: { summary: 'done', evidence: ['run'] } })
  assert.equal(refused.code, 'class_mismatch', JSON.stringify(refused))
  assert.equal(refused.declared, 'L0')
  assert.equal(refused.actual, 'L1')
  assert.equal(refused.source, 'git-base', JSON.stringify(refused))
  assert.equal(refused.baseCommit, base)
  // Current contract: git-base attributes only files the scope names; two.js stays outside the row.
  assert.ok(refused.files.includes('one.js') && !refused.files.includes('two.js'), JSON.stringify(refused.files))
})

test('a file already dirty at creation is not attributed to the row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'w2-baseline-'))
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['config', 'user.email', 'w2@example.com'], { cwd: dir })
  execFileSync('git', ['config', 'user.name', 'W2'], { cwd: dir })
  execFileSync('git', ['commit', '--allow-empty', '-qm', 'base'], { cwd: dir })
  writeFileSync(join(dir, 'other.js'), 'someone else\n')
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const registry = new Map([['changeClass', { classify: (input) => computeChangeClass(input) }]])
  const ctx = { logger: { warn() {}, info() {} }, provide(n, s) { registry.set(n, s); return s }, effect(fn) { fn(); return () => {} }, on() {}, get(n) { return registry.get(n) }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  const created = service.create(dir, { title: 'dirty baseline', role: 'BACKEND', changeClass: 'L0', scope: ['mine.js'], chatId: 'chat-1', acceptance: ['the result is measured'] })
  const task = service.get(dir, created.id)
  assert.equal(task.id, created.id)
  assert.ok(task.baseline !== undefined && task.baseline['other.js'] !== undefined, JSON.stringify(task.baseline))
  writeFileSync(join(dir, 'mine.js'), 'mine\n')
  const reviewed = service.update(dir, { id: task.id, expectedRevision: task.revision, status: 'review', result: { summary: 'done', evidence: ['run'] } })
  assert.equal(reviewed.ok, true, JSON.stringify(reviewed))
  const closed = service.close(dir, { id: task.id, chatId: 'chat-1', actor: 'orchestrator', result: { summary: 'done', evidence: ['run'] } })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(service.get(dir, task.id).status, 'done')
})
