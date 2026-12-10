/*
PROOF: the row's parent session removes a false or stale shell-guard record with a reason
Behavior: task_close on a tester row whose guard record names the tester session passes with
  shellResolution {reason, by: "root"} only when the call comes from the row's PARENT session;
  the record is marked resolved with the reason, the row closes, and the tester's other rows stop
  refusing. A child session or a foreign root gets shell_resolution_root_required; by backend/docs
  keeps the area-owner rule and its preset check; the root resolution does not stand in for the
  area owner; without a resolution the old product_shell_violation refusal is unchanged.
Fails when: "root" is accepted from any session, the record is not removed (the tester's rows
  stay blocked), the area rule is replaced by root, or an owner resolution now frees other rows.
Production path: plugins/taskboard/taskboard.mjs (shellResolutionRefusal's root branch, close and
  closeMany record removal, task_close's shellResolution schema).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../taskboard.mjs'

const file = 'plugins/project-state/README.md'
const TESTER = 'tester-session'
const ROOT = 'root-session'

function board(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-shell-root-'))
  t.after(() => {})
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  mkdirSync(join(dir, 'plugins', 'project-state'), { recursive: true })
  writeFileSync(join(dir, file), 'export const x = 1\n')
  const hash = createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')
  writeFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), JSON.stringify([{ sessionId: TESTER, files: [file], hashes: { [file]: hash } }]))
  // The tester session is leased to another row, so the close SKIPS the interrupt (no subagent
  // runtime in this harness) while the row still names it - which is what the guard record is.
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows, agents: [{ sessionId: TESTER, role: 'TESTER', currentTaskId: 'task-elsewhere', status: 'active' }] }, null, 2) + '\n')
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

const row = (id, overrides = {}) => ({
  id,
  revision: 1,
  title: id,
  status: 'review',
  priority: 'normal',
  chatId: 'chat-1',
  parentSessionId: ROOT,
  childSessionIds: [TESTER],
  result: { summary: 'done', evidence: ['proof'] },
  caseIds: [],
  children: [],
  createdAt: '2026-01-05T00:00:00.000Z',
  updatedAt: '2026-01-05T00:00:00.000Z',
  ...overrides,
})

const recordOf = (dir) => JSON.parse(readFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), 'utf8'))[0]

test('the parent session removes the record with a reason and the row closes', (t) => {
  const { dir, service } = board(t, [row('task-tester')])
  const refused = service.close(dir, { id: 'task-tester', parentSessionId: ROOT })
  assert.equal(refused.code, 'product_shell_violation', JSON.stringify(refused))
  // A CHILD (the tester itself) cannot sign as root.
  const child = service.close(dir, { id: 'task-tester', parentSessionId: TESTER, shellResolution: { reason: 'not mine', by: 'root' } })
  assert.equal(child.code, 'shell_resolution_root_required', JSON.stringify(child))
  // A foreign root is not the row's parent either.
  const foreign = service.close(dir, { id: 'task-tester', parentSessionId: 'other-root', shellResolution: { reason: 'not mine', by: 'root' } })
  assert.equal(foreign.code, 'shell_resolution_root_required', JSON.stringify(foreign))
  // The reason is required, as for every resolution.
  const noReason = service.close(dir, { id: 'task-tester', parentSessionId: ROOT, shellResolution: { reason: ' ', by: 'root' } })
  assert.equal(noReason.code, 'shell_resolution_reason_required', JSON.stringify(noReason))
  // THE PARENT'S RESOLUTION: the record is marked resolved with the reason; the row closes.
  const closed = service.close(dir, { id: 'task-tester', parentSessionId: ROOT, shellResolution: { reason: 'the record came from another process, not the tester', by: 'root' } })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
  assert.equal(closed.task.shellResolution.by, 'root')
  const record = recordOf(dir)
  assert.equal(record.resolved.by, 'ROOT')
  assert.equal(record.resolved.reason, 'the record came from another process, not the tester')
  assert.deepEqual(record.resolved.files, [file])
})

test('after the root removal the tester\'s other rows close; an owner resolution keeps the old row scope', (t) => {
  const { dir, service } = board(t, [row('task-a'), row('task-b'), row('task-c')])
  // The area-owner path is unchanged: it signs THIS row and leaves the record for the others.
  const owner = service.close(dir, { id: 'task-a', parentSessionId: ROOT, actorPreset: 'backend', shellResolution: { reason: 'the plugins/ edit is B2 work, kept', by: 'backend' } })
  assert.equal(owner.ok, true, JSON.stringify(owner))
  assert.equal(recordOf(dir).resolved, undefined, 'the owner resolution must not free another row')
  const stillBlocked = service.close(dir, { id: 'task-b', parentSessionId: ROOT })
  assert.equal(stillBlocked.code, 'product_shell_violation', JSON.stringify(stillBlocked))
  // The parent removes the record: its rows stop refusing.
  const root = service.close(dir, { id: 'task-b', parentSessionId: ROOT, shellResolution: { reason: 'stale record', by: 'root' } })
  assert.equal(root.ok, true, JSON.stringify(root))
  const after = service.close(dir, { id: 'task-c', parentSessionId: ROOT })
  assert.equal(after.ok, true, JSON.stringify(after))
})

test('root does not replace the area owner: by backend still needs the backend preset', (t) => {
  const { dir, service } = board(t, [row('task-owner')])
  const wrongPreset = service.close(dir, { id: 'task-owner', parentSessionId: ROOT, actorPreset: 'orchestrator', shellResolution: { reason: 'reviewed', by: 'backend' } })
  assert.equal(wrongPreset.code, 'shell_resolution_role_required', JSON.stringify(wrongPreset))
})

test('the task_close tool accepts by root from the parent session', async (t) => {
  const { dir, tools } = board(t, [row('task-tool', { chatId: ROOT })])
  const close = tools.get('task_close')
  const exec = { agent: { id: ROOT, session: { header: { cwd: dir, agentPreset: 'orchestrator' } } } }
  const closed = await close.execute({ id: 'task-tool', shellResolution: { reason: 'false record from another process', by: 'root' } }, exec)
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(recordOf(dir).resolved.by, 'ROOT')
})

test('the parent session closes a batch of tester rows with one root resolution', (t) => {
  const { dir, service } = board(t, [row('task-batch-a'), row('task-batch-b')])
  const batch = service.closeMany(dir, { ids: ['task-batch-a', 'task-batch-b'], parentSessionId: ROOT, shellResolution: { reason: 'stale record, both rows are the tester\'s', by: 'root' } })
  assert.equal(batch.ok, true, JSON.stringify(batch))
  assert.equal(batch.closed, 2, JSON.stringify(batch))
  assert.deepEqual(batch.results.map((entry) => entry.status), ['done', 'done'])
  assert.equal(recordOf(dir).resolved.by, 'ROOT')
})
