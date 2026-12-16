/*
PROOF: the /state command creates and rejects plan items for the owner path with CAS
Behavior: {"op":"create","kind":"plan",...} writes an approved PLAN item for the human (owner)
  path; a non-owner create (role architect) stays proposed; an edit with a stale expectedRevision
  is refused revision_conflict and leaves the file unchanged; {"op":"reject",...} sets status
  rejected, appends the reason to the body, keeps the file and regenerates the views.
Fails when: an owner create is proposed, a non-owner create is approved, a stale write lands,
  a reject deletes the entity or loses its reason, or a refusal lacks its code.
Production path: plugins/project-state/index.mjs (/state handler), lib/plan-fields.mjs
  (planBuildFields, planRejectUpdate), lib/state-service-edit.mjs (CAS).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.mjs'

function host(cwd) {
  let command = null
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() { return () => {} },
    effect() { return () => {} },
    commands: { register(definition) { command = definition } },
  }
  const service = apply(ctx, { now: () => '2026-01-01T00:00:00.000Z' })
  const invoke = async (op) => command.handler({ rawInput: JSON.stringify(op), agent: { session: { header: { cwd } } } })
  return { service, invoke }
}

test('owner create, non-owner propose, stale edit and reject with reason', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'plan-command-'))
  const { service, invoke } = host(cwd)
  const created = await invoke({
    op: 'create', kind: 'plan', title: 'First item', body: 'Do the work', order: 1, batchId: 'B-1',
    verification: 'proof', completionCondition: 'checks are green', stopReasons: ['blocked', 'wait'],
  })
  assert.equal(created.kind, 'success', created.text)
  const payload = JSON.parse(created.text)
  assert.match(payload.id, /^PLAN-\d{3,}$/)
  const file = await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8')
  assert.match(file, /status: approved/)
  assert.match(file, /batchId: B-1/)
  assert.match(file, /verification: proof/)
  assert.match(file, /stopReasons: \[blocked, wait\]/)

  const proposed = await service.create(cwd, 'plan', { title: 'Architect item', order: 2, role: 'architect' })
  assert.equal(proposed.ok, true, JSON.stringify(proposed))
  const proposedFile = await readFile(join(cwd, 'state', 'plan', proposed.id + '.md'), 'utf8')
  assert.match(proposedFile, /status: proposed/)

  const stale = await invoke({ op: 'edit', id: payload.id, expectedRevision: 7, patch: { title: 'Stale' } })
  assert.equal(stale.kind, 'error')
  assert.match(stale.text, /revision_conflict/)
  assert.equal(await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8'), file)

  const edited = await invoke({ op: 'edit', id: payload.id, expectedRevision: 1, patch: { title: 'Renamed' } })
  assert.equal(edited.kind, 'success', edited.text)
  const rejected = await invoke({ op: 'reject', id: payload.id, expectedRevision: 2, reason: 'No longer needed' })
  assert.equal(rejected.kind, 'success', rejected.text)
  const rejectedFile = await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8')
  assert.match(rejectedFile, /status: rejected/)
  assert.match(rejectedFile, /No longer needed/)

  const staleReject = await invoke({ op: 'reject', id: payload.id, expectedRevision: 2, reason: 'Again' })
  assert.equal(staleReject.kind, 'error')
  assert.match(staleReject.text, /revision_conflict/)
  const noReason = await invoke({ op: 'reject', id: proposed.id, expectedRevision: 1, reason: '  ' })
  assert.equal(noReason.kind, 'error')
  assert.match(noReason.text, /reject_reason_required/)
})
