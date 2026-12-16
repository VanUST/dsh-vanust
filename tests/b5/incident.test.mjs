/*
PROOF: incident rows carry class/severity/classBy, need the owner's authority and hold a reserved lane
Behavior: taskboard.create/update accept class (incident|committed|improvement), severity (only with incident) and classBy {by, quote?}; incident and severity need the owner or the owner's verbatim quote (incident_owner_required, severity_requires_incident); the reserved lane holds two unclosed incidents and one blocker (incident_lane_full, incident_blocker_busy); incidents do not count against the work-in-flight cap; rows carry class, severity and classBy; delegate_task declares the class enum and skips board_limit only for an incident.
Fails when: an agent sets incident without the owner, severity rides a non-incident row, a third incident enters the lane, a second blocker holds it, an incident counts as work in flight, or delegate_task still counts an incident as new work.
Production path: plugins/taskboard/taskboard.mjs (create, update, rows), plugins/orchestrator/lib/orch-delegate-schema.mjs and orch-delegate-phase-a.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/taskboard/taskboard.mjs'
import { createDelegateTask } from '../../plugins/orchestrator/lib/orch-delegate-schema.mjs'

function board({ maxTasks } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-incident-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000, ...(maxTasks === undefined ? {} : { maxTasks }) })
  return { dir, service: registry.get('taskboard') }
}

function driver(rows) {
  const calls = []
  const taskboard = { agents: () => [], findAgent: () => undefined, list: () => rows, get: () => undefined, create: (cwd, input) => { calls.push(input); return { ok: false, code: 'stub_refused' } } }
  const ctx = { logger: { warn() {}, info() {} }, get: (name) => name === 'taskboard' ? taskboard : undefined }
  const tool = createDelegateTask({ ctx, provider: 'spawn', childProvider: 'deepseek-official', childModel: 'deepseek-flash', maxBriefChars: 20000 })
  const agent = { id: 'chat-1', session: { header: { id: 'chat-1', cwd: process.cwd() } } }
  return { calls, tool, delegate: (args) => tool.execute(args, { agent, signal: new AbortController().signal }) }
}

const base = { title: 'Task', role: 'BACKEND', chatId: 'chat-1', chore: true, choreReason: 'incident test' }

test('incident and severity need the owner or the owner verbatim quote', () => {
  const { dir, service } = board()
  assert.equal(service.create(dir, { ...base, class: 'incident' }).code, 'incident_owner_required')
  assert.equal(service.create(dir, { ...base, class: 'incident', classBy: { by: 'agent' } }).code, 'incident_owner_required')
  assert.equal(service.create(dir, { ...base, severity: 'blocker' }).code, 'severity_requires_incident')
  const quoted = service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'agent', quote: 'the stand is down' } })
  assert.ok(quoted.id, JSON.stringify(quoted))
  assert.deepEqual([quoted.class, quoted.severity, quoted.classBy], ['incident', 'blocker', { by: 'agent', quote: 'the stand is down' }])
  assert.ok(service.create(dir, { ...base, title: 'Owner incident', class: 'incident', classBy: { by: 'owner' } }).id)
})

test('the lane holds two unclosed incidents and one blocker, and the row carries the fields', () => {
  const { dir, service } = board()
  assert.ok(service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } }).id)
  assert.ok(service.create(dir, { ...base, class: 'incident', classBy: { by: 'owner' } }).id)
  assert.equal(service.create(dir, { ...base, class: 'incident', classBy: { by: 'owner' } }).code, 'incident_lane_full')
  const anotherBlocker = service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } })
  assert.ok(['incident_lane_full', 'incident_blocker_busy'].includes(anotherBlocker.code), JSON.stringify(anotherBlocker))
  const rows = service.list(dir)
  assert.ok(rows.some((row) => row.class === 'incident' && row.severity === 'blocker' && row.classBy?.by === 'owner'), JSON.stringify(rows))
})

test('an incident does not consume the work-in-flight cap, a committed row does', () => {
  const { dir, service } = board({ maxTasks: 1 })
  assert.ok(service.create(dir, { ...base, title: 'Committed' }).id)
  assert.equal(service.create(dir, { ...base, title: 'Next committed' }).code, 'board_full')
  assert.ok(service.create(dir, { ...base, title: 'Incident', class: 'incident', classBy: { by: 'owner' } }).id)
})

test('delegate_task skips board_limit only for an incident and declares the class', async () => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ id: 'open-' + i, revision: 1, status: 'open', title: 'open', role: 'BACKEND', preset: 'backend' }))
  const { calls, tool, delegate } = driver(rows)
  assert.deepEqual(tool.parameters.properties.class.enum, ['incident', 'committed', 'improvement', 'invariant'])
  await assert.rejects(() => delegate({ ...base, title: 'Committed', objective: 'work', acceptance: ['measured'] }), /board_limit/)
  assert.equal(calls.length, 0, 'a refused board_limit call creates a row')
  const incident = await delegate({ ...base, title: 'Incident', objective: 'restore', acceptance: ['measured'], class: 'incident', classBy: { by: 'owner' } })
  assert.equal(incident.code, 'stub_refused', JSON.stringify(incident))
  assert.deepEqual([calls.length, calls[0].class], [1, 'incident'], 'an incident is counted as new work or created without its class')
})
