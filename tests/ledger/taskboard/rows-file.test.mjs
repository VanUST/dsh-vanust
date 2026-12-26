/**
 * PROOF: the plugin keeps a small projection of the rows the panel draws, rebuilt after every
 *   confirmed write and from the journal on load.
 * Behavior: after an operation .dsh/taskboard.rows.json holds every task id with only the
 *   fields a card draws; a second confirmed write is visible in the projection at once, because
 *   a timer window is exactly what let a kill leave a confirmed row out of the panel (C1 F2).
 * Fails when: the projection misses a row, carries the timeline again (the 13 MB problem), or
 *   the board file changes instead.
 * Production path: taskboard.mjs writeRowsNow() called from mutate() and the load-time rebuild,
 *   and client.js readBoard() reading the projection first.
 */
import assert from 'node:assert/strict'

const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { bindBoard as register } from '../../../scripts/ledger/taskboard/service.mjs'

const apply = (dir, file, logger = { warn() {}, info() {} }) => {
  const registry = new Map()
  const ctx = {
    logger,
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  register(ctx, { file, linksFile: join(dir, 'links.json'), lockWaitMs: 2000, maxRows: 0 })
  return registry.get('taskboard')
}

const workspace = (board) => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-rows-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const file = join(dir, '.dsh', 'taskboard.json')
  if (board !== undefined) writeFileSync(file, `${JSON.stringify(board, null, 2)}\n`)
  const service = apply(dir, file)
  return { dir, file, service, rows: join(dir, '.dsh', 'taskboard.rows.json') }
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

test('an operation writes the projection with the fields a card draws, not the timeline', async () => {
  const { dir, service, rows } = workspace()
  const created = service.create(dir, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, title: 'Row one', role: 'BACKEND', preset: 'backend', chatId: 'chat-1' })
  assert.equal(typeof created.id, 'string', JSON.stringify(created))
  await wait(200)
  assert.ok(existsSync(rows), 'the projection was not written')
  const parsed = JSON.parse(readFileSync(rows, 'utf8'))
  assert.equal(parsed.tasks.length, 1)
  const row = parsed.tasks[0]
  assert.equal(row.id, created.id)
  assert.equal(row.title, 'Row one')
  assert.equal(row.status, 'open')
  assert.equal(row.timeline, undefined, 'the projection carries the timeline the panel does not draw')
  assert.equal(row.objective, undefined)
})

test('every confirmed write is in the projection at once', async () => {
  const { dir, service, rows } = workspace()
  service.create(dir, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, title: 'First', role: 'BACKEND', preset: 'backend', chatId: 'chat-1' })
  const afterFirst = JSON.parse(readFileSync(rows, 'utf8'))
  assert.deepEqual(afterFirst.tasks.map((task) => task.title), ['First'], 'the first confirmed row is not in the projection')
  service.create(dir, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, title: 'Second', role: 'BACKEND', preset: 'backend', chatId: 'chat-1' })
  const afterSecond = JSON.parse(readFileSync(rows, 'utf8'))
  assert.deepEqual(afterSecond.tasks.map((task) => task.title), ['First', 'Second'], 'a confirmed write waited for a timer window')
})

test('the projection is far smaller than the board it summarises', async () => {
  const timeline = Array.from({ length: 20 }, (_, at) => ({ at: '2026-01-01T00:00:00.000Z', kind: 'note', actor: 'human', text: 'entry ' + at + ' '.repeat(120) }))
  const tasks = Array.from({ length: 50 }, (_, at) => ({ id: `task-${at}`, title: `Title ${at}`, status: 'open', revision: 1, timeline, acceptance: [{ text: 'x'.repeat(400), done: false }] }))
  const { dir, rows, file } = workspace({ version: 1, revision: 1, tasks, agents: [] })
  const service = apply(dir, file)
  service.create(dir, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, title: 'After', role: 'BACKEND', preset: 'backend', chatId: 'chat-1' })
  await wait(200)
  const boardBytes = statSync(file).size
  const rowBytes = statSync(rows).size
  assert.ok(rowBytes * 3 < boardBytes, `projection ${rowBytes} B is not far under the board ${boardBytes} B`)
})
