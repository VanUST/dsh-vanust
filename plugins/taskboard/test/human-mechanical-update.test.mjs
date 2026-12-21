/*
PROOF: a scope-only mechanical edit keeps the existing human layer, and an unglossed identifier names the fix
Behavior: task_update with only scope carries the stored human layer without retyping it; a title change still requires human; humanFieldProblem refuses case_run with the identifier and the way to explain it.
Fails when: a scope edit demands human again, a meaningful edit loses the human requirement, or the refusal omits the identifier or the correction.
Production path: plugins/taskboard/lib/apply-tools.mjs (task_update) and plugins/host-kit/index.mjs (humanFieldProblem).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../taskboard.mjs'
import { humanFieldProblem } from '../lib/model.mjs'

const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }

function board() {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-human-mechanical-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: [] }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const call = (name, args) => tools.get(name).execute(args, { agent: { id: 'chat-1', session: { header: { cwd: dir } } } })
  return { dir, service: registry.get('taskboard'), call }
}

test('a scope-only update preserves human and a title change still requires it', async () => {
  const { dir, service, call } = board()
  const created = service.create(dir, { title: 'scope row', role: 'BACKEND', chatId: 'chat-1', reqId: 'REQ-1', scope: ['plugins/a.mjs'], human: HUMAN })
  const before = service.get(dir, created.id)
  const updated = await call('task_update', { id: created.id, expectedRevision: before.revision, scope: ['plugins/a.mjs', 'plugins/b.mjs'] })
  assert.equal(updated.ok, true, JSON.stringify(updated))
  const after = service.get(dir, created.id)
  assert.deepEqual(after.human, HUMAN)
  assert.deepEqual(after.scope, ['plugins/a.mjs', 'plugins/b.mjs'])
  const refused = await call('task_update', { id: created.id, expectedRevision: after.revision, title: 'changed title' })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'human_required')
})

test('an unglossed identifier refusal names the identifier and the way to fix it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-human-gloss-'))
  const refused = humanFieldProblem({ ...HUMAN, fromYou: 'запусти case_run' }, dir)
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'human_identifier_unglossed')
  assert.match(String(refused.message), /case_run/)
  assert.match(String(refused.message), /identifier/)
  assert.match(String(refused.message), /what it does/)
  assert.match(String(refused.message), /TERMINOLOGY\.md/)
})
