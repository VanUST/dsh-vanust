/*
PROOF: the panel's /test-cases command creates, edits and retires a case through the same tools
Behavior: the command's record op creates a case from the owner's fields (steps, expected,
  command) and the file is in docs/cases; update edits it with the compare-and-set; deprecate
  with a reason then remove deletes it and the removed case is no longer in the library; an
  active case still cannot be removed before deprecate, so the evidence rule is not weakened.
Fails when: the panel cannot create a case (it can only edit what exists), the command skips the
  case tools' own checks, or a delete erases an active case without the retirement step.
Production path: plugins/test-cases/test-cases.mjs (the test-cases command's record/create verb).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../test-cases.mjs'

const HUMAN = { what: 'кейс заводит владелец', why: 'форма панели', status: 'проверено', fromYou: 'хочу сам' }

function harness() {
  const cwd = mkdtempSync(join(tmpdir(), 'test-cases-command-'))
  mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
  writeFileSync(join(cwd, 'probe.mjs'), 'console.log("ok")\n')
  const commands = new Map()
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    get(name) { return registry.get(name) },
    on() {},
    tools: { register(tool) { registry.set(tool.name, tool); return () => {} } },
    systemPrompt: { section() { return () => {} }, getSectionOrder: () => undefined },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
  }
  apply(ctx, { dir: 'docs/cases' })
  const command = commands.get('test-cases')
  const call = async (op) => {
    const out = await command.handler({ rawInput: JSON.stringify(op), agent: { id: 'owner-session', session: { header: { cwd } } } })
    return out.kind === 'success' ? { ok: true, value: JSON.parse(out.text) } : { ok: false, text: out.text }
  }
  return { cwd, call }
}

const recordArgs = (overrides = {}) => ({
  title: 'The probe passes',
  requirement: 'The probe reports the expected outcome',
  expected: 'the probe exits 0',
  automated: true,
  testPath: 'probe.mjs',
  runCommand: 'node probe.mjs',
  reqId: 'REQ-1',
  authorRole: 'backend',
  purpose: 'implementation',
  human: HUMAN,
  steps: ['run the probe'],
  ...overrides,
})

test('the panel creates, edits and retires a case through the command', async () => {
  const { cwd, call } = harness()
  const created = await call({ op: 'record', ...recordArgs() })
  assert.equal(created.ok, true, JSON.stringify(created))
  const id = created.value.case.id
  assert.equal(existsSync(join(cwd, 'docs', 'cases', id + '.json')), true)
  const edited = await call({ op: 'update', id, expectedRevision: created.value.case.revision, expected: 'the probe exits 0 and prints ok', human: HUMAN })
  assert.equal(edited.ok, true, JSON.stringify(edited))
  // An active case cannot be removed before it is retired: the storage rule is not weakened.
  const early = await call({ op: 'remove', id, expectedRevision: edited.value.case.revision })
  assert.equal(early.ok, false, JSON.stringify(early))
  assert.match(early.text, /CASE_NOT_REMOVABLE/)
  const deprecated = await call({ op: 'deprecate', id, expectedRevision: edited.value.case.revision, reason: 'the owner retired it' })
  assert.equal(deprecated.ok, true, JSON.stringify(deprecated))
  const removed = await call({ op: 'remove', id, expectedRevision: deprecated.value.case.revision })
  assert.equal(removed.ok, true, JSON.stringify(removed))
  assert.equal(existsSync(join(cwd, 'docs', 'cases', id + '.json')), false)
  const listed = await call({ op: 'list' })
  assert.equal(listed.value.cases.some((entry) => entry.id === id), false, 'the removed case is not in the library')
})
