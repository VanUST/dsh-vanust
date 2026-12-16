/*
PROOF: a task another chat created is visible, closed and edited from the root, refused to a child,
  and never restored as open after it was closed.
Behavior: task_list with the workspace scope returns the foreign row with its chatId; the ROOT
  closes and edits it with an explicit scope: 'workspace'; a CHILD gets the named refusals
  (other_chat without the claim, workspace_scope_child with it); the close mirrors status done, so
  a lost board restored from the project journal brings back the open foreign task and never the
  closed one.
Fails when: the workspace read hides the foreign row; the root cannot close or edit it; a child
  slips a write through; or the restore resurrects a closed foreign task as open.
Production path: plugins/taskboard/taskboard.mjs (writable, workspaceScope, close, restoreOnLoad)
and mirror.mjs (the TASK status the restore reads).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../taskboard.mjs'

const HUMAN = { what: 'проверка', why: 'нужен человек', status: 'в работе', fromYou: 'делай' }

/** A minimal project-state core: the close mirrors the TASK here and the restore reads it back. */
function journalCore() {
  const rows = new Map()
  const state = {
    async list() { return { rows: [...rows.values()].map((row) => ({ id: row.id, status: row.frontmatter.status, boardId: row.frontmatter.boardId })) } },
    async get(id) {
      const row = rows.get(id)
      return row === undefined ? null : { frontmatter: row.frontmatter, body: row.frontmatter.body ?? '' }
    },
    async create(_kind, payload) {
      const id = 'TASK-' + (rows.size + 1)
      rows.set(id, { id, revision: 1, frontmatter: { ...payload, revision: 1 } })
      return { ok: true, id }
    },
    async update(id, patch) {
      const row = rows.get(id)
      if (row === undefined) return { ok: false, code: 'not_found' }
      row.frontmatter = { ...row.frontmatter, ...patch }
      row.revision += 1
      return { ok: true }
    },
  }
  return { rows, core: { open: () => state } }
}

function harness(dir, core) {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const file = join(dir, '.dsh', 'taskboard.json')
  writeFileSync(file, JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const root = { id: 'root-1', session: { header: { id: 'root-1', cwd: dir } } }
  const child = { id: 'child-1', session: { header: { id: 'child-1', cwd: dir, parentSession: 'root-1' } } }
  const agents = { get: (id) => (id === 'root-1' ? root : id === 'child-1' ? child : undefined) }
  const tools = new Map()
  const registry = new Map()
  const ctx = {
    logger: { info() {}, warn() {} },
    provide(name, service) { registry.set(name, service); return service },
    get(name) {
      if (name === 'ccProjectState') return core
      if (name === 'agents') return agents
      return registry.get(name)
    },
    on() { return () => {} },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file, linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000, maxRows: 0 })
  return { service: registry.get('taskboard'), tools, root, child, file }
}

const create = (service, dir, title) => service.create(dir, { human: HUMAN, title, reqId: 'REQ-X', chatId: 'chat-other', role: 'BACKEND', preset: 'backend' })
// A row with reqIds closes only with a run (closeOne's needs_run gate). The run is a reference:
// this harness has no Analysis Record, so the board records it and asks no record to admit it.
const RUN = [{ caseId: 'CASE-X', runId: 'RUN-X', coveredCriterionIds: ['AC-1'] }]
const review = (service, dir, id) => service.update(dir, {
  id,
  expectedRevision: service.get(dir, id).revision,
  patch: { status: 'review', result: { summary: 'done', evidence: ['proof'] } },
})
const tool = async (tools, name, args, agent) => tools.get(name).execute(args, { agent })

test('the workspace read returns a foreign row with the chatId the panel marks it by', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-cross-chat-'))
  const { rows, core } = journalCore()
  const { service, tools, root } = harness(dir, core)
  const foreign = create(service, dir, 'Foreign task')
  assert.equal(foreign.chatId, 'chat-other')
  const listed = await tool(tools, 'task_list', { scope: 'workspace' }, root)
  const row = listed.tasks.find((entry) => entry.id === foreign.id)
  assert.equal(row?.chatId, 'chat-other', 'the workspace read lost the chat that owns the row')
  assert.equal(rows.size, 1, 'the row was not mirrored as a TASK')
})

test('the root closes and edits a foreign task with the explicit workspace scope', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-cross-chat-'))
  const { rows, core } = journalCore()
  const { service, tools, root } = harness(dir, core)
  const foreign = create(service, dir, 'Foreign task')
  const edited = await tool(tools, 'task_update', { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, title: 'Edited by the root', human: HUMAN, scope: 'workspace' }, root)
  assert.equal(edited.ok, true, JSON.stringify(edited))
  assert.equal(service.get(dir, foreign.id).title, 'Edited by the root')
  review(service, dir, foreign.id)
  const closed = await tool(tools, 'task_close', { id: foreign.id, scope: 'workspace', resultRuns: RUN }, root)
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task?.status, 'done')
  const mirrored = [...rows.values()].map((row) => row.frontmatter.status)
  assert.deepEqual(mirrored, ['done'], 'the close did not mirror status done, so a restore would reopen it')
})

test('a child gets a named refusal, with and without the workspace claim', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-cross-chat-'))
  const { core } = journalCore()
  const { service, tools, child } = harness(dir, core)
  const foreign = create(service, dir, 'Foreign task')
  const plain = await tool(tools, 'task_update', { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, title: 'x', human: HUMAN }, child)
  assert.equal(plain.ok, false)
  assert.equal(plain.code, 'other_chat', JSON.stringify(plain))
  const widened = await tool(tools, 'task_update', { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, title: 'x', human: HUMAN, scope: 'workspace' }, child)
  assert.equal(widened.ok, false)
  assert.equal(widened.code, 'workspace_scope_child', JSON.stringify(widened))
  const closed = await tool(tools, 'task_close', { id: foreign.id, scope: 'workspace' }, child)
  assert.equal(closed.ok, false)
  assert.equal(closed.code, 'workspace_scope_child', JSON.stringify(closed))
})

test('a closed foreign task is not restored as open; its open sibling is', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-cross-chat-'))
  const { core } = journalCore()
  const first = harness(dir, core)
  const closed = create(first.service, dir, 'Foreign closed')
  const open = create(first.service, dir, 'Foreign open')
  review(first.service, dir, closed.id)
  const outcome = await tool(first.tools, 'task_close', { id: closed.id, scope: 'workspace', resultRuns: RUN }, first.root)
  assert.equal(outcome.ok, true, JSON.stringify(outcome))
  // A LOST BOARD: a second workspace has no board rows, only the project journal above.
  const empty = mkdtempSync(join(tmpdir(), 'taskboard-cross-chat-lost-'))
  const second = harness(empty, core)
  await second.service.whenRestored(empty)
  const restored = second.service.list(empty, { all: true })
  assert.equal(restored.some((row) => row.id === closed.id), false, 'the closed foreign task was resurrected')
  assert.equal(restored.some((row) => row.id === open.id), true, 'the open foreign task was not restored')
})
