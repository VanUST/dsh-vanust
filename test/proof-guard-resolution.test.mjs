/*
PROOF: a shell-audit record with a file fingerprint stops refusing once the file is back at its
previous content, the area owner can take a false record off with a reason, and a surviving product
edit still refuses at every close door.
Behavior: REQ-295 AC-1 - the record stores the sha256 of each file after the command; the close
  refuses only while the file still carries that content, and a file reverted to HEAD stops matching
  and closes. AC-2 - the owner of the file's area (BACKEND for plugins/) resolves a false record with
  a reason, the record itself carries who resolved it and why, and then the close accepts; a record
  without hashes (the previous format) still refuses until it is resolved. AC-3 - a surviving product
  edit is refused by close, closeMany and task_batch alike; resolution without a reason or by the
  wrong area is refused.
Fails when: a record keeps refusing after the file was reverted; a false record cannot be resolved
  by its owner with a reason; a surviving edit closes through any door; or the resolve call accepts
  a reasonless or foreign-area request.
Production path: scripts/ledger/taskboard/service.mjs (fileHash, shellViolationRefusal,
  resolveShellViolation, close/closeMany/applyMany) and the record written by
  plugins/proof-guard/proof-guard.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../scripts/ledger/taskboard/service.mjs'

const AT = '2026-01-05T00:00:00.000Z'
const FILE = 'plugins/sample/product.mjs'
const HEAD_CONTENT = 'export const value = 1\n'
const EDITED_CONTENT = 'export const value = 2\n'
const sha = (text) => createHash('sha256').update(text).digest('hex')
const accept = (id) => ({ id, chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'Accepted on the shell-audit result.', evidence: ['node --test test/proof-guard-resolution.test.mjs'] } })

function plugin(dir) {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return registry.get('taskboard')
}

/** A task in review with a shell-audit record naming `root`, and the product file at HEAD. */
function harness(record) {
  const dir = mkdtempSync(join(tmpdir(), 'proof-guard-resolution-'))
  const service = plugin(dir)
  const task = service.create(dir, { title: 'work accepted after the shell audit', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const reviewed = service.update(dir, { id: task.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(reviewed?.ok, true, JSON.stringify(reviewed))
  mkdirSync(join(dir, 'plugins', 'sample'), { recursive: true })
  writeFileSync(join(dir, FILE), HEAD_CONTENT)
  if (record !== undefined) writeFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), `${JSON.stringify([record])}\n`)
  return { dir, service, id: task.id }
}

const hashedRecord = () => ({ at: AT, sessionId: 'root', tool: 'pwsh', files: [FILE], hashes: { [FILE]: sha(EDITED_CONTENT) } })

test('REQ-295-C01: a record refuses only while the file still carries the recorded content', () => {
  const { dir, service, id } = harness(hashedRecord())
  // The file is back at HEAD: the recorded hash no longer matches, so the close accepts.
  const closed = service.close(dir, accept(id))
  assert.equal(closed.ok, true, `a reverted file kept refusing: ${JSON.stringify(closed)}`)
  assert.equal(closed.task?.status, 'done', JSON.stringify(closed))
})

test('REQ-295-C03: a surviving product edit refuses at close, closeMany and task_batch', () => {
  const { dir, service, id } = harness(hashedRecord())
  writeFileSync(join(dir, FILE), EDITED_CONTENT)
  const single = service.close(dir, accept(id))
  assert.equal(single.ok, false, 'close accepted a surviving product edit')
  assert.equal(single.code, 'product_shell_violation', JSON.stringify(single))
  const many = service.closeMany(dir, { ids: [id], chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'x', evidence: ['y'] } })
  assert.equal(many.ok, false, 'closeMany accepted a surviving product edit')
  assert.equal(many.results?.[0]?.code, 'product_shell_violation', JSON.stringify(many))
  const batch = service.applyMany(dir, [{ op: 'close', id, resultSummary: 'x', resultEvidence: ['y'] }], 'orchestrator', 'root')
  assert.equal(batch.ok, false, 'task_batch accepted a surviving product edit')
  assert.equal(batch.results?.[0]?.code, 'product_shell_violation', JSON.stringify(batch))
  assert.equal(service.get(dir, id)?.status, 'review', 'a refused close changed the row')
})

test('REQ-295-C02: the area owner resolves a false record with a reason and the close accepts', () => {
  // The previous record format has no hashes, so it refuses until it is resolved - even though
  // the file is already back at HEAD. That is the false record the owner must take off.
  const { dir, service, id } = harness({ at: AT, sessionId: 'root', tool: 'pwsh', files: [FILE] })
  const before = service.close(dir, accept(id))
  assert.equal(before.ok, false, 'a record without hashes did not refuse')
  assert.equal(before.code, 'product_shell_violation', JSON.stringify(before))
  const noReason = service.resolveShellViolation(dir, { sessionId: 'root', role: 'BACKEND', reason: '', files: [FILE] })
  assert.equal(noReason.ok, false, JSON.stringify(noReason))
  assert.equal(noReason.code, 'reason_required', JSON.stringify(noReason))
  const foreign = service.resolveShellViolation(dir, { sessionId: 'root', role: 'DOCS', reason: 'not my area', files: [FILE] })
  assert.equal(foreign.ok, false, JSON.stringify(foreign))
  assert.equal(foreign.code, 'area_not_owned', JSON.stringify(foreign))
  const resolved = service.resolveShellViolation(dir, { sessionId: 'root', role: 'BACKEND', reason: 'the edit is gone: the file is back at HEAD', files: [FILE] })
  assert.equal(resolved.ok, true, JSON.stringify(resolved))
  assert.equal(resolved.resolved, 1, JSON.stringify(resolved))
  const record = JSON.parse(readFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), 'utf8'))[0]
  assert.equal(record.resolved?.by, 'BACKEND', JSON.stringify(record))
  assert.match(String(record.resolved?.reason), /back at HEAD/)
  const closed = service.close(dir, accept(id))
  assert.equal(closed.ok, true, `a resolved record still refused: ${JSON.stringify(closed)}`)
})
