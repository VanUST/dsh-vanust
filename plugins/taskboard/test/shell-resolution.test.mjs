/*
PROOF: the owner of a changed area resolves a product_shell_violation for one row, with a reason
Behavior: task_close accepts shellResolution {reason, by}; by must be the owner of every changed
  area (backend for plugins/, docs for docs/) and the acting preset must match; the reason is
  required; a valid resolution closes the row and writes a shell_resolution event with the files,
  while another row of the same session still gets product_shell_violation; without a resolution
  the old refusal is unchanged.
Fails when: a non-owner resolves, an empty reason closes, the resolution frees another row, or the
  refusal disappears without a resolution.
Production path: plugins/taskboard/taskboard.mjs (shellAreaOwner, shellResolutionRefusal, close,
  closeOne, task_close parameters).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../taskboard.mjs'

const file = 'plugins/x.mjs'

function board(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-shell-resolution-'))
  t.after(() => {})
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  mkdirSync(join(dir, 'plugins'), { recursive: true })
  writeFileSync(join(dir, file), 'export const x = 1\n')
  const hash = createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')
  writeFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), JSON.stringify([{ sessionId: 'sess-1', files: [file], hashes: { [file]: hash } }]))
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard'), tools }
}

const row = (id) => ({ id, revision: 1, title: id, status: 'review', priority: 'normal', chatId: 'chat-1', parentSessionId: 'sess-1', result: { summary: 'done', evidence: ['proof'] }, caseIds: [], childSessionIds: [], createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' })

test('without a resolution the shell gate refuses; the owner with a reason resolves it', (t) => {
  const { dir, service } = board(t, [row('task-1')])
  const refused = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1' })
  assert.equal(refused.code, 'product_shell_violation', JSON.stringify(refused))
  const wrongReason = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1', shellResolution: { reason: ' ', by: 'backend' } })
  assert.equal(wrongReason.code, 'shell_resolution_reason_required', JSON.stringify(wrongReason))
  const wrongRole = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1', shellResolution: { reason: 'reviewed', by: 'docs' } })
  assert.equal(wrongRole.code, 'shell_resolution_role_required', JSON.stringify(wrongRole))
  const wrongPreset = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1', actorPreset: 'tester', shellResolution: { reason: 'reviewed', by: 'backend' } })
  assert.equal(wrongPreset.code, 'shell_resolution_role_required', JSON.stringify(wrongPreset))
  const closed = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1', actorPreset: 'backend', shellResolution: { reason: 'the core change is B2 work, kept', by: 'backend' } })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
  assert.equal(closed.task.shellResolution.by, 'backend')
  assert.deepEqual(closed.task.shellResolution.files, [file])
  assert.ok(closed.task.timeline.some((entry) => entry.kind === 'shell_resolution' && entry.text.includes('B2 work')))
})

test('a resolution on one row does not free another row of the same session', (t) => {
  const { dir, service } = board(t, [row('task-1'), row('task-2')])
  const first = service.close(dir, { id: 'task-1', parentSessionId: 'sess-1', actorPreset: 'backend', shellResolution: { reason: 'resolved', by: 'backend' } })
  assert.equal(first.ok, true, JSON.stringify(first))
  const second = service.close(dir, { id: 'task-2', parentSessionId: 'sess-1' })
  assert.equal(second.code, 'product_shell_violation', JSON.stringify(second))
})

test('a delegated session reads its preset from the session header and signs backend', async (t) => {
  const delegatedRow = row('task-delegated'); delegatedRow.chatId = 'sess-1'
  const { dir, tools } = board(t, [delegatedRow])
  const close = tools.get('task_close')
  const exec = { agent: { id: 'sess-1', session: { header: { cwd: dir, agentPreset: 'backend' } } } }
  const closed = await close.execute({ id: 'task-delegated', shellResolution: { reason: 'the core change is B2 work, kept', by: 'backend' } }, exec)
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.shellResolution.by, 'backend')
})

test('a root without a preset still refuses the resolution', async (t) => {
  const { dir, tools } = board(t, [row('task-root')])
  const close = tools.get('task_close')
  const exec = { agent: { id: 'sess-1', session: { header: { cwd: dir } } } }
  const refused = await close.execute({ id: 'task-root', shellResolution: { reason: 'reviewed', by: 'backend' } }, exec)
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'shell_resolution_role_required')
})
