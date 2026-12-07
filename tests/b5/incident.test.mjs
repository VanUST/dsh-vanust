/*
PROOF: incident rows carry class/severity/classBy, need the owner's authority and hold a reserved lane
Behavior: taskboard.create/update accept class (incident|committed|improvement), severity (only with
  incident) and classBy {by: owner|agent, quote?}; class incident and severity are refused without
  the owner or the owner's verbatim quote (incident_owner_required, severity_requires_incident);
  the reserved lane holds at most two unclosed incidents and one blocker (incident_lane_full,
  incident_blocker_busy); incidents do not count against the work-in-flight cap; the rows projection
  carries class, severity and classBy; delegate_task skips board_limit for class incident.
Fails when: an agent sets incident without the owner, severity rides a non-incident row, a third
  incident enters the lane, a second blocker holds it, an incident counts as work in flight, or the
  projection drops the fields.
Production path: plugins/taskboard/taskboard.mjs (classOf/classByOf/incidentRefusal, create/update,
  ROW_FIELDS/rowsText, tool parameters) and plugins/orchestrator/orchestrator.mjs (board_limit skip,
  delegate_task parameters and create call).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/taskboard/taskboard.mjs'

function board({ maxTasks } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-incident-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000, ...(maxTasks === undefined ? {} : { maxTasks }) })
  return { dir, service: registry.get('taskboard'), tools }
}

const base = { title: 'Task', role: 'BACKEND', chatId: 'chat-1', chore: true, choreReason: 'incident test' }

test('incident and severity need the owner or the owner verbatim quote', () => {
  const { dir, service } = board()
  const bare = service.create(dir, { ...base, class: 'incident' })
  assert.equal(bare.code, 'incident_owner_required', JSON.stringify(bare))
  const agent = service.create(dir, { ...base, class: 'incident', classBy: { by: 'agent' } })
  assert.equal(agent.code, 'incident_owner_required', JSON.stringify(agent))
  const severity = service.create(dir, { ...base, severity: 'blocker' })
  assert.equal(severity.code, 'severity_requires_incident', JSON.stringify(severity))
  const quoted = service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'agent', quote: 'the stand is down' } })
  assert.ok(quoted.id, JSON.stringify(quoted))
  assert.equal(quoted.class, 'incident')
  assert.equal(quoted.severity, 'blocker')
  assert.deepEqual(quoted.classBy, { by: 'agent', quote: 'the stand is down' })
  const owner = service.create(dir, { ...base, title: 'Owner incident', class: 'incident', classBy: { by: 'owner' } })
  assert.ok(owner.id, JSON.stringify(owner))
})

test('the lane holds two unclosed incidents and one blocker, and the row carries the fields', () => {
  const { dir, service } = board()
  service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } })
  const second = service.create(dir, { ...base, class: 'incident', classBy: { by: 'owner' } })
  assert.ok(second.id, JSON.stringify(second))
  const third = service.create(dir, { ...base, class: 'incident', classBy: { by: 'owner' } })
  assert.equal(third.code, 'incident_lane_full', JSON.stringify(third))
  const anotherBlocker = service.create(dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } })
  assert.ok(['incident_lane_full', 'incident_blocker_busy'].includes(anotherBlocker.code), JSON.stringify(anotherBlocker))
  const rows = service.list(dir)
  assert.ok(rows.some((row) => row.class === 'incident' && row.severity === 'blocker' && row.classBy?.by === 'owner'), JSON.stringify(rows))
})

test('an incident does not consume the work-in-flight cap, a committed row does', () => {
  const { dir, service } = board({ maxTasks: 1 })
  const committed = service.create(dir, { ...base, title: 'Committed' })
  assert.ok(committed.id, JSON.stringify(committed))
  const next = service.create(dir, { ...base, title: 'Next committed' })
  assert.equal(next.code, 'board_full', JSON.stringify(next))
  const incident = service.create(dir, { ...base, title: 'Incident', class: 'incident', classBy: { by: 'owner' } })
  assert.ok(incident.id, JSON.stringify(incident))
})

test('delegate_task skips board_limit only for an incident', () => {
  const source = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
  assert.match(source, /attachTaskId === '' && args\.class !== 'incident'/, 'delegate_task still counts an incident as new in-flight work')
  assert.match(source, /class: \{ type: 'string', enum: \['incident', 'committed', 'improvement', 'invariant'\]/, 'delegate_task does not declare the class parameter')
})
