// Independent B5 (task row class/severity/owner right/reserved lane) driver.
// Calls the taskboard service with the actions a user or producer sends: create a row with
// class incident/committed/improvement, severity, classBy; the service refuses or accepts per
// ARCH-INCIDENT-1. Fails when the row does not carry the fields, an agent sets incident or
// severity without the owner's authority, the lane holds more than two incidents or two blockers,
// or an incident is counted as work in flight.
// Run: node docs/cases/drivers/t-live-b5.mjs
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail })
}
function board(options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'b5-driver-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000, ...options })
  return { dir, service: registry.get('taskboard') }
}
const base = { title: 'Row', role: 'BACKEND', chatId: 'chat-1', chore: true, choreReason: 'b5 driver' }

const owner = board()
const bare = owner.service.create(owner.dir, { ...base, class: 'incident' })
check('incident without the owner is refused', bare.code === 'incident_owner_required', JSON.stringify(bare))
const agent = owner.service.create(owner.dir, { ...base, class: 'incident', classBy: { by: 'agent' } })
check('incident by an agent without the owner quote is refused', agent.code === 'incident_owner_required', JSON.stringify(agent))
const severity = owner.service.create(owner.dir, { ...base, severity: 'blocker' })
check('severity without incident is refused', severity.code === 'severity_requires_incident', JSON.stringify(severity))
const quoted = owner.service.create(owner.dir, { ...base, title: 'Quoted', class: 'incident', severity: 'blocker', classBy: { by: 'agent', quote: 'the stand is down' } })
check('owner-quoted incident carries class, severity and classBy', quoted.id !== undefined && quoted.class === 'incident' && quoted.severity === 'blocker' && quoted.classBy?.by === 'agent' && quoted.classBy?.quote === 'the stand is down', JSON.stringify(quoted))
const rows = owner.service.list(owner.dir)
check('the rows projection carries class, severity and classBy', rows.some((row) => row.class === 'incident' && row.severity === 'blocker' && row.classBy?.by === 'agent' && row.classBy?.quote === 'the stand is down'), JSON.stringify(rows.slice(0, 3)))

const lane = board()
const first = lane.service.create(lane.dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } })
const secondBlocker = lane.service.create(lane.dir, { ...base, class: 'incident', severity: 'blocker', classBy: { by: 'owner' } })
check('a second blocker is refused', secondBlocker.code === 'incident_blocker_busy', JSON.stringify(secondBlocker))
const second = lane.service.create(lane.dir, { ...base, class: 'incident', classBy: { by: 'owner' } })
check('a second incident enters the lane', first.id !== undefined && second.id !== undefined, JSON.stringify({ first, second }))
const third = lane.service.create(lane.dir, { ...base, class: 'incident', classBy: { by: 'owner' } })
check('a third incident is refused by the lane', third.code === 'incident_lane_full', JSON.stringify(third))

const cap = board({ maxTasks: 1 })
const committed = cap.service.create(cap.dir, { ...base, title: 'Committed' })
const nextCommitted = cap.service.create(cap.dir, { ...base, title: 'Next committed' })
const incident = cap.service.create(cap.dir, { ...base, title: 'Incident', class: 'incident', classBy: { by: 'owner' } })
check('an incident does not consume the work cap, a committed row does', committed.id !== undefined && nextCommitted.code === 'board_full' && incident.id !== undefined, JSON.stringify({ committed, nextCommitted, incident }))

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
