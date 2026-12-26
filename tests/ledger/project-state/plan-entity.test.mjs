/*
PROOF: a plan item is a ledger entity of kind plan with execution fields and one owner-controlled revision
Behavior: the architect proposes recordId/itemId/title/body/order/verification/completionCondition/stopReasons/batchId;
  the owner confirms and edits fields and links by expectedRevision; lowering a confirmed verification level,
  a substituted role, a stale revision and a link of a foreign kind are refused and write nothing; an old
  item without the new fields still reads; journal replay reproduces fields and links; the completion
  fingerprint changes when an approved item is edited; the projection joins the item to REQ, case and TASK.
Fails when: a field or link is lost, a non-owner or stale write lands, a level is lowered, replay differs,
  the projection drops the join, or an approved edit leaves the completion fingerprint unchanged.
Production path: scripts/ledger/project-state/lib/plan-fields.mjs, state-base.mjs, state-model.mjs,
  state-service-edit.mjs, state-service-link.mjs, completion-context.mjs, views-data.mjs, merge.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'
import { completionContext } from '../../../scripts/ledger/project-state/lib/completion-context.mjs'
import { mergeStates } from '../../../scripts/ledger/project-state/lib/merge.mjs'

const clock = () => '2026-12-15T00:00:00.000Z'
async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'project-state-plan-'))
  const state = createStateService({ cwd, now: clock })
  await state.ready
  return { cwd, state }
}

test('plan item fields, owner revision, stale role refusals, replay and projection join', async () => {
  const { cwd, state } = await workspace()
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  await writeFile(join(cwd, 'docs', 'cases', 'case-1.json'), JSON.stringify({ id: 'case-1', reqId: 'REQ-001', status: 'verified' }))
  const foreign = await state.create('plan', { title: 'Stolen', recordId: 'rec', itemId: 'R-1', role: 'backend' })
  assert.equal(foreign.code, 'plan_role_required')
  const proposed = await state.create('plan', {
    title: 'Item', body: 'Text', recordId: 'rec', itemId: 'R-1', order: 1, role: 'architect',
    verification: 'proof', completionCondition: 'green', stopReasons: ['blocked', 'blocked', 'wait'], batchId: 'B-1',
  })
  assert.equal(proposed.ok, true, JSON.stringify(proposed))
  assert.equal(proposed.path, join('state', 'plan', 'PLAN-001.md'))
  const first = await readFile(join(cwd, 'state', 'plan', 'PLAN-001.md'), 'utf8')
  for (const line of ['kind: plan', 'status: proposed', 'verification: proof', 'completionCondition: green', 'stopReasons: [blocked, wait]', 'batchId: B-1']) assert.ok(first.includes(line + '\n'), line)
  const old = await state.create('plan', { title: 'Old', recordId: 'rec', itemId: 'R-2', role: 'architect' })
  const oldText = await readFile(join(cwd, 'state', 'plan', old.id + '.md'), 'utf8')
  assert.equal(/verification|completionCondition|stopReasons|batchId/.test(oldText), false, 'an old item does not grow new fields')
  assert.equal((await state.get(old.id)).frontmatter.kind, 'plan')
  const req = await state.create('req', { title: 'Req', criteria: ['c'], analysisRef: { initiative: 'rec', requirementId: 'R-1' } })
  const task = await state.create('task', { title: 'Task', reqId: req.id, status: 'active' })
  const linked = await state.create('plan', { title: 'Linked', recordId: 'rec', itemId: 'R-3', role: 'architect', links: [{ kind: 'req', id: req.id }] })
  assert.equal(linked.ok, true, JSON.stringify(linked))
  const linkedRead = await state.get(linked.id)
  assert.equal(linkedRead.frontmatter.links[0].id, req.id)
  assert.match(linkedRead.frontmatter.links[0].hash, /^[0-9a-f]{64}$/)
  const confirmed = await state.update(proposed.id, {
    expectedRevision: 1, origin: 'human', status: 'approved', title: 'Owner item', order: 2,
    verification: 'case', completionCondition: 'done', stopReasons: ['stop'], batchId: 'B-2',
  })
  assert.equal(confirmed.ok, true, JSON.stringify(confirmed))
  const written = await state.get(proposed.id)
  assert.equal(written.frontmatter.verification, 'case')
  assert.equal(written.frontmatter.completionCondition, 'done')
  assert.deepEqual(written.frontmatter.stopReasons, ['stop'])
  assert.equal(written.frontmatter.batchId, 'B-2')
  assert.equal(written.frontmatter.status, 'approved')
  const before = await readFile(join(cwd, 'state', 'plan', 'PLAN-001.md'), 'utf8')
  assert.equal((await state.update(proposed.id, { expectedRevision: 2, origin: 'human', verification: 'proof' })).code, 'plan_verification_lowered')
  assert.equal((await state.update(proposed.id, { expectedRevision: 1, origin: 'human', title: 'Stale' })).code, 'revision_conflict')
  assert.equal((await state.update(proposed.id, { expectedRevision: 2, origin: 'human', role: 'architect', title: 'Sub' })).code, 'plan_owner_required')
  assert.equal(await readFile(join(cwd, 'state', 'plan', 'PLAN-001.md'), 'utf8'), before, 'refused writes change nothing')
  const link = await state.link(proposed.id, task.id, { origin: 'human', expectedRevision: 2 })
  assert.equal(link.ok, true, JSON.stringify(link))
  assert.equal(link.link.kind, 'task')
  assert.match(link.link.hash, /^[0-9a-f]{64}$/)
  assert.equal((await state.link(proposed.id, req.id, { origin: 'human', expectedRevision: 2 })).code, 'revision_conflict')
  assert.equal((await state.link(proposed.id, old.id, { origin: 'human', expectedRevision: 3 })).code, 'plan_link_kind_invalid')
  const reloaded = createStateService({ cwd, now: clock })
  await reloaded.ready
  const read = await reloaded.get(proposed.id)
  assert.equal(read.frontmatter.verification, 'case')
  assert.equal(read.frontmatter.links.length, 1)
  assert.equal((await reloaded.replay()).ok, true)
  assert.equal((await reloaded.regenerateViews()).ok, true)
  const plan = JSON.parse(await readFile(join(cwd, 'state', 'views', 'plan.json'), 'utf8'))
  const item = plan.items.find((entry) => entry.id === proposed.id)
  assert.equal(item.body, 'Text', 'the plan item body reaches the projection')
  assert.deepEqual(item.requirements.map((entry) => entry.reqId), [req.id])
  assert.deepEqual(item.cases.map((entry) => entry.id), ['case-1'])
  assert.deepEqual(item.tasks.map((entry) => entry.id), [task.id])
  assert.equal(/initiative|инициатив/i.test(await readFile(join(cwd, 'state', 'views', 'plan.md'), 'utf8')), false)
  const fingerprint = completionContext(cwd).plan.fingerprint
  assert.equal((await reloaded.update(proposed.id, { expectedRevision: 3, origin: 'human', title: 'Edited' })).ok, true)
  assert.notEqual(completionContext(cwd).plan.fingerprint, fingerprint, 'an approved edit changes the completion fingerprint')
})

test('a link that does not resolve keeps the item unapproved', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'Req', criteria: ['c'] })
  const plan = await state.create('plan', { title: 'Item', recordId: 'rec', itemId: 'R-9', role: 'architect' })
  assert.equal((await state.link(plan.id, req.id, { origin: 'human', expectedRevision: 1 })).ok, true)
  await rm(join(cwd, 'state', 'req', req.id + '.md'))
  const refused = await state.update(plan.id, { expectedRevision: 2, origin: 'human', status: 'approved' })
  assert.equal(refused.code, 'plan_link_unresolved')
  assert.equal((await state.get(plan.id)).frontmatter.status, 'proposed', 'the unresolved link keeps the item unapproved')
  assert.equal((await state.regenerateViews()).ok, true)
  const projected = JSON.parse(await readFile(join(cwd, 'state', 'views', 'plan.json'), 'utf8'))
  assert.deepEqual(projected.items.find((entry) => entry.id === plan.id).unresolvedLinks, [{ kind: 'req', id: req.id }])
})

test('a merge collision between two plan items renumbers one and keeps both', async () => {
  const one = await workspace()
  const two = await workspace()
  const first = await one.state.create('plan', { title: 'First', recordId: 'record-a', itemId: 'R-1', role: 'architect', verification: 'independent' })
  const second = await two.state.create('plan', { title: 'Second', recordId: 'record-b', itemId: 'R-2', role: 'architect' })
  assert.equal(first.id, 'PLAN-001')
  assert.equal(second.id, 'PLAN-001')
  const file = async (dir) => ({
    'state/events.jsonl': await readFile(join(dir, 'state', 'events.jsonl'), 'utf8'),
    'state/plan/PLAN-001.md': await readFile(join(dir, 'state', 'plan', 'PLAN-001.md'), 'utf8'),
  })
  const merged = mergeStates({ ours: await file(one.cwd), theirs: await file(two.cwd), now: clock() })
  assert.equal(merged.ok, true, JSON.stringify(merged))
  assert.deepEqual(merged.entities.map((entity) => entity.id).sort(), ['PLAN-001', 'PLAN-002'])
  assert.deepEqual(merged.entities.map((entity) => entity.fm.recordId + '#' + entity.fm.itemId).sort(), ['record-a#R-1', 'record-b#R-2'])
})
