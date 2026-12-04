/*
PROOF: the human layer is required and linted on a new task; legacy reads carry human_missing.
Behavior: taskboard create refuses a missing human, a placeholder, a forbidden substitute and an
  over-limit text; a complete human with an explained internal name passes and is stored.
Fails when: a new task is written without human, jargon passes, or a valid human is refused.
Production path: plugins/taskboard/taskboard.mjs humanFieldProblem and create.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/taskboard/taskboard.mjs'

const HUMAN = { what: 'закрыть строку', why: 'владельцу нужен итог', status: 'в работе', fromYou: 'подтвердить' }
function board() {
  const dir = mkdtempSync(join(tmpdir(), 'b14-taskboard-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 0, tasks: [] }) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard'), tools, call: (args) => tools.get('task_create').execute(args, { agent: { id: 'root-1', session: { header: { cwd: dir } } } }) }
}

test('a new task without human is refused before write', async () => {
  const { call } = board()
  const result = await call({ title: 'No human', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'human_required')
})

test('a placeholder, a forbidden substitute and an over-limit human are refused', async () => {
  const { call } = board()
  assert.equal((await call({ title: 'Todo', role: 'BACKEND', chatId: 'chat-1', human: { ...HUMAN, what: 'TODO' } })).code, 'human_placeholder')
  assert.equal((await call({ title: 'Jargon', role: 'BACKEND', chatId: 'chat-1', human: { ...HUMAN, what: 'зелёный гейт' } })).code, 'human_jargon')
  assert.equal((await call({ title: 'Long', role: 'BACKEND', chatId: 'chat-1', human: { ...HUMAN, what: 'x'.repeat(501) } })).code, 'human_too_long')
})

test('a complete human with an explained internal name is stored', async () => {
  const { call } = board()
  const result = await call({ title: 'Human', role: 'BACKEND', chatId: 'chat-1', human: { ...HUMAN, what: 'human (человеческая формулировка) первой' } })
  assert.equal(typeof result.id, 'string', JSON.stringify(result))
  assert.equal(result.human.what, 'human (человеческая формулировка) первой')
})
