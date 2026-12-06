/*
PROOF: the close gates read the declaration they ask the caller for, and measure the task, not the tree
Behavior: task_update applies changeClass and the following close sees the new class; the close
  measures the class over the task's own scope, so a foreign heavier file in the same worktree
  does not turn a scoped L1 row into class_mismatch; a file this row changed outside its declared
  scope still raises the class (L2 over the baseline, at least L1 without one); an empty scope is
  a NAMED refusal (scope_required, source scope-empty), never a whole-tree L2; shellResolution
  always needs the matching preset, with the human path as the named exception.
Fails when: update accepts changeClass and drops it; a foreign package.json turns a scoped L1 row
  into class_mismatch; an out-of-scope edit of this row is ignored; an empty scope reads the whole
  dirty tree; or a close without actorPreset resolves a product_shell_violation.
Production path: plugins/taskboard/taskboard.mjs (update, classifyChange, closeOne's class gate,
  shellResolutionRefusal).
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

// A repo with a base commit, then the working-tree edits named in `after`. `hash` reads the
// file as it is now, so a row's baseline can name the bytes that were already dirty at its start.
function repo(initial, after) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-close-gates-'))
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
  return { dir, base, hash: (path) => createHash('sha256').update(readFileSync(join(dir, path))).digest('hex') }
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

test('a file this row changed outside its declared scope still raises the class', () => {
  const { dir, base, hash } = repo(
    { 'plugins/a.mjs': 'export const a = 1\n', 'package.json': '{"name":"before"}\n' },
    { 'plugins/a.mjs': 'export const a = 2\n', 'package.json': '{"name":"after"}\n' },
  )
  // The row starts now: a.mjs and package.json are already dirty, so the baseline records their
  // bytes. Only package.json moves again, outside the declared scope - that edit is this row's.
  const baseline = { 'plugins/a.mjs': hash('plugins/a.mjs'), 'package.json': hash('package.json') }
  writeFileSync(join(dir, 'package.json'), '{"name":"after","version":"2"}\n')
  const service = harness(dir, {
    rows: [row('task-1', { scope: ['plugins/a.mjs'], changeClass: 'L1', baseCommit: base, baseline })],
    classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'class_mismatch', JSON.stringify(closed))
  assert.equal(closed.actual, 'L2', 'the out-of-scope own edit was not classified')
  assert.deepEqual(closed.files, ['package.json'], 'the refusal must name the out-of-scope file')
})

test('a row that changed only outside its scope cannot claim L0', () => {
  const { dir, base } = repo(
    { 'plugins/a.mjs': 'export const a = 1\n', 'package.json': '{"name":"before"}\n' },
    { 'package.json': '{"name":"after"}\n' },
  )
  // No baseline (the dirty tree dropped it), so the scope attributes: a.mjs is unchanged and the
  // out-of-scope package.json must still stop the row from claiming L0.
  const service = harness(dir, {
    rows: [row('task-1', { scope: ['plugins/a.mjs'], changeClass: 'L0', baseCommit: base })],
    classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'class_mismatch', JSON.stringify(closed))
  assert.equal(closed.actual, 'L1', 'the L1 floor for an out-of-scope change is gone')
})

test('an empty scope is a named refusal, not a whole-tree L2', () => {
  const { dir, base } = gitSandbox()
  const service = harness(dir, {
    rows: [row('task-1', { scope: [], changeClass: 'L1', baseCommit: base })],
    classify: ({ files }) => (files.some((file) => file === 'package.json') ? 'L2' : 'L1'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'scope_required', JSON.stringify(closed))
  assert.equal(closed.source, 'scope-empty', 'the result does not name the empty scope')
  assert.equal(closed.actual, 'L1', 'the empty scope was silently promoted to L2')
  assert.deepEqual(closed.files, [], 'no file is attributed by an empty scope')
  assert.match(closed.message, /names no path in its scope/)
})

test('an empty scope with a baseline measures the row own files and names the scope', () => {
  const { dir, base } = repo({ 'plugins/a.mjs': 'export const a = 1\n' }, { 'plugins/a.mjs': 'export const a = 2\n' })
  // The baseline was empty, so a.mjs is this row's own edit; the class is measured over it and
  // the missing scope is named in the refusal instead of the whole tree being read.
  const service = harness(dir, {
    rows: [row('task-1', { scope: [], changeClass: 'L0', baseCommit: base, baseline: {} })],
    classify: ({ files }) => (files.length > 0 ? 'L1' : 'L0'),
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'class_mismatch', JSON.stringify(closed))
  assert.equal(closed.actual, 'L1')
  assert.equal(closed.source, 'scope-empty', 'the measurement does not name the missing scope')
})

test('an empty scope with nothing changed still closes', () => {
  const { dir, base } = repo({ 'plugins/a.mjs': 'export const a = 1\n' }, {})
  const service = harness(dir, {
    rows: [row('task-1', { scope: [], changeClass: 'L1', baseCommit: base })],
    classify: () => 'L2',
  })
  const closed = service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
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
