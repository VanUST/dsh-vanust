/*
PURPOSE   R-H10 AC-1: when the core task is blocked, the already active dependent stops while an
          independent task stays active. Input: a temporary taskboard with task-core, task-dependent
          (dependsOn task-core) and task-independent, all active; block task-core through the real
          taskboard service. Output: exit 0 only when dependent is not active and independent is
          active; exit 1 naming the observed statuses.
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'
const now = '2026-01-05T00:00:00.000Z'
const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', createdAt: now, updatedAt: now, caseIds: [], childSessionIds: [], acceptance: ['the result is measured'], ...overrides })
let failed = null
let step = 'start'
const dir = mkdtempSync(join(tmpdir(), 'h24-r10-'))
try {
  step = 'block-core-stops-active-dependent'
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 5, tasks: [row('task-core'), row('task-dependent', { dependsOn: ['task-core'] }), row('task-independent')] }, null, 2) + '\n')
  const registry = new Map()
  const ctx = { logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service }, effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  const blocked = service.update(dir, { id: 'task-core', expectedRevision: 1, chatId: 'chat-1', patch: { status: 'blocked', reason: 'local blocker' } })
  assert.equal(blocked.ok, true, 'the core task is blocked through the taskboard service')
  const core = service.get(dir, 'task-core').status
  const dependent = service.get(dir, 'task-dependent').status
  const independent = service.get(dir, 'task-independent').status
  assert.notEqual(dependent, 'active', `the active dependent must stop when the core is blocked (core=${core}, dependent=${dependent}, independent=${independent})`)
  assert.equal(independent, 'active', `the independent task must stay active (dependent=${dependent}, independent=${independent})`)
  console.log(JSON.stringify({ ok: true, check: 'h24-r10', core, dependent, independent }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, tasks: 3 }, coveredCriterionIds: ['AC-1'] }))
} catch (error) { failed = error; console.error(JSON.stringify({ ok: false, check: 'h24-r10', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) })) } finally { (await import('node:fs')).rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
