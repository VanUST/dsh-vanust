/*
PROOF: the close gates read the declaration they ask the caller for
Behavior: task_update applies changeClass and the following close sees the new class; the close
  measures the class over the task's own scope, not a foreign heavier file in the same worktree,
  while a task whose own file is heavier is still refused; shellResolution always needs the
  matching preset, with the human path as the named exception.
Fails when: update accepts changeClass and drops it; a foreign package.json turns a scoped L1 row
  into class_mismatch; or a close without actorPreset resolves a product_shell_violation.
Production path: plugins/taskboard/taskboard.mjs (update, classifyChange, shellResolutionRefusal).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../taskboard.mjs'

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

function harness(dir, { rows, classify, violations }) {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  if (violations !== undefined) writeFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), JSON.stringify(violations))
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  if (classify !== undefined) registry.set('changeClass', { classify })
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  return registry.get('taskboard')
}

function gitSandbox() {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-close-gates-'))
  mkdirSync(join(dir, 'plugins'), { recursive: true })
  writeFileSync(join(dir, 'plugins', 'a.mjs'), 'export const a = 1\n')
  writeFileSync(join(dir, 'package.json'), '{"name":"before"}\n')
  const git = (...args) => execFileSync('git', ['-c', 'user.email=probe@example.com', '-c', 'user.name=Probe', ...args], { cwd: dir, encoding: 'utf8' })
  git('init', '-q')
  git('add', '-A')
  git('commit', '-qm', 'base')
  const base = git('rev-parse', 'HEAD').trim()
  writeFileSync(join(dir, 'plugins', 'a.mjs'), 'export const a = 2\n')
  writeFileSync(join(dir, 'package.json'), '{"name":"after","version":"1"}\n')
  return { dir, base }
}

test('task_update applies changeClass and the following close sees the new class', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-close-gates-'))
  const service = harness(dir, { rows: [row('task-1', { changeClass: 'L0' })], classify: () => 'L1' })
  const updated = service.update(dir, { id: 'task-1', expectedRevision: 1, chatId: 'chat-1', parentSessionId: 'sess-1', patch: { changeClass: 'L1' } })
  assert.equal(updated.ok, true, JSON.stringify(updated))
  assert.equal(updated.task.changeClass, 'L1', 'task_update accepted changeClass and dropped it')
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
})

test('the close measures the task scope, not a foreign heavier file', () => {
  const { dir, base } = gitSandbox()
  const service = harness(dir, {
    rows: [row('task-1', { scope: ['plugins/a.mjs'], changeClass: 'L1', baseCommit: base })],
    classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
})

test('a task whose own file is heavier is still refused class_mismatch', () => {
  const { dir, base } = gitSandbox()
  const service = harness(dir, {
    rows: [row('task-1', { scope: ['package.json'], changeClass: 'L1', baseCommit: base })],
    classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'class_mismatch', JSON.stringify(closed))
})

test('shellResolution always needs the matching preset; the human path is the exception', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-close-gates-'))
  mkdirSync(join(dir, 'plugins'), { recursive: true })
  writeFileSync(join(dir, 'plugins', 'x.mjs'), 'export const x = 1\n')
  const hash = createHash('sha256').update(readFileSync(join(dir, 'plugins', 'x.mjs'))).digest('hex')
  const violations = [{ sessionId: 'sess-1', files: ['plugins/x.mjs'], hashes: { 'plugins/x.mjs': hash } }]
  const service = harness(dir, { rows: [row('task-1'), row('task-2'), row('task-3'), row('task-4')], violations })

  const noPreset = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1', shellResolution: { reason: 'kept', by: 'backend' } })
  assert.equal(noPreset.code, 'shell_resolution_role_required', JSON.stringify(noPreset))

  const human = service.close(dir, { id: 'task-2', chatId: 'chat-1', parentSessionId: 'sess-1', actor: 'human', shellResolution: { reason: 'kept by the owner', by: 'backend' } })
  assert.equal(human.ok, true, JSON.stringify(human))

  const owner = service.close(dir, { id: 'task-3', chatId: 'chat-1', parentSessionId: 'sess-1', actorPreset: 'backend', shellResolution: { reason: 'kept by the owner', by: 'backend' } })
  assert.equal(owner.ok, true, JSON.stringify(owner))

  const wrongPreset = service.close(dir, { id: 'task-4', chatId: 'chat-1', parentSessionId: 'sess-1', actorPreset: 'orchestrator', shellResolution: { reason: 'kept', by: 'backend' } })
  assert.equal(wrongPreset.code, 'shell_resolution_role_required', JSON.stringify(wrongPreset))
})
