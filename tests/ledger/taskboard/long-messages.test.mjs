/*
PROOF: messages between agents survive taskboard storage whole, whatever their length
Behavior: task_create stores objective (4001), scope/constraints/acceptance/criteria texts (501) and
  reason/choreReason (1001) in full; task_update and task_note keep the full text and the timeline;
  the last character of every long field survives, and the first 500 characters are identical.
Fails when: a field is sliced at 500, 1000 or 4000 characters, or a note rewrites history short.
Production path: scripts/ledger/taskboard/lib/rules.mjs, model.mjs, service-writes.mjs,
  service-lifecycle.mjs, timeline.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'

function board() {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-long-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const registry = new Map()
  apply({
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

const long = (size, last) => 'x'.repeat(size - 1) + last
const keeps = (value, size, last) => typeof value === 'string' && value.length === size && value.endsWith(last) && value.slice(0, 500) === 'x'.repeat(500)

test('501, 1001 and 4001 character messages survive create, update and note whole', () => {
  const { dir, service } = board()
  const objective = long(4001, 'O')
  const scope = long(501, 'S')
  const constraint = long(501, 'C')
  const acceptance = long(501, 'A')
  const criteria = long(501, 'K')
  const reason = long(1001, 'R')
  const choreReason = long(1001, 'H')
  const created = service.create(dir, {
    title: 'long messages', role: 'BACKEND', preset: 'backend', chatId: 'chat-1',
    objective, scope: [scope], constraints: [constraint], acceptance: [acceptance],
    criteria: [{ id: 'AC-1', text: criteria }], reason, chore: true, choreReason,
  })
  assert.equal(typeof created.id, 'string', JSON.stringify(created))
  const stored = service.get(dir, created.id)
  assert.ok(keeps(stored.objective, 4001, 'O'), 'objective lost its tail')
  assert.ok(keeps(stored.scope[0], 501, 'S'), 'scope lost its tail')
  assert.ok(keeps(stored.constraints[0], 501, 'C'), 'constraint lost its tail')
  assert.ok(keeps(stored.acceptance[0].text, 501, 'A'), 'acceptance lost its tail')
  assert.ok(keeps(stored.criteria[0].text, 501, 'K'), 'criterion lost its tail')
  assert.ok(keeps(stored.reason, 1001, 'R'), 'reason lost its tail')
  assert.ok(keeps(stored.choreReason, 1001, 'H'), 'chore reason lost its tail')

  const updatedObjective = long(4001, 'U')
  const summary = long(4001, 'M')
  const updated = service.update(dir, {
    id: created.id, expectedRevision: stored.revision, chatId: 'chat-1',
    patch: { objective: updatedObjective, reason: long(1001, 'Q'), result: { summary } },
  })
  assert.equal(updated.ok, true, JSON.stringify(updated))
  const afterUpdate = service.get(dir, created.id)
  assert.ok(keeps(afterUpdate.objective, 4001, 'U'), 'updated objective lost its tail')
  assert.ok(keeps(afterUpdate.reason, 1001, 'Q'), 'updated reason lost its tail')
  assert.ok(keeps(afterUpdate.result.summary, 4001, 'M'), 'result summary lost its tail')

  const note = long(1001, 'N')
  const noted = service.note(dir, { id: created.id, text: note, chatId: 'chat-1' })
  assert.equal(noted.ok, true, JSON.stringify(noted))
  assert.ok(keeps(noted.note, 1001, 'N'), 'the note answer lost its tail')
  const afterNote = service.get(dir, created.id)
  assert.ok(keeps(afterNote.timeline.at(-1).text, 1001, 'N'), 'the stored note lost its tail')
})

test('more items than a field allows are refused with field, size and limit', () => {
  const { dir, service } = board()
  const many = Array.from({ length: 51 }, (_, at) => 'check ' + at)
  const refused = service.create(dir, { title: 'many items', role: 'BACKEND', chatId: 'chat-1', acceptance: many })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'field_too_many')
  assert.equal(refused.field, 'acceptance')
  assert.equal(refused.size, 51)
  assert.equal(refused.limit, 50)
  const created = service.create(dir, { title: 'one item', role: 'BACKEND', chatId: 'chat-1' })
  const updated = service.update(dir, { id: created.id, expectedRevision: created.revision, chatId: 'chat-1', patch: { acceptance: many } })
  assert.equal(updated.ok, false)
  assert.equal(updated.code, 'field_too_many')
  assert.equal(service.get(dir, created.id).acceptance.length, 0, 'a refused update stores nothing')
})
