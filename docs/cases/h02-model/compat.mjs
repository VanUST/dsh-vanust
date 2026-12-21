/*
PURPOSE
  H02 AC-3 acceptance: the old format is read without writing; an absent item is not deleted;
  a rejected item does not come back; an absent status does not approve; an absent field does
  not clear the stored value or its links; the preview before the owner's confirmation writes
  nothing.
INPUTS
  a disposable copy of the old project state, scripts/lib/plan/intake-plan.mjs and the state core.
OUTPUTS
  exit 0 with ok lines when the behaviour holds, exit 1 with the first failed expectation.
KEYWORDS  H02, compatible read, old format, rejected, preview, missing fields, AC-3
*/
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { makeFixture, hashTree, sameTree } from './fixture.mjs'
import { stateFor, currentPlanItems, planPreviewItems, commitPlanItems } from '../../../scripts/lib/plan/intake-plan.mjs'

const { dir, stateDir, originalHashes } = makeFixture('h02-compat')
const state = await stateFor(dir)
const initiative = 'harness-evolution'
assert.ok(state, 'the project state core is available')

async function planRows() { return (await state.list('plan')).rows }
async function itemOf(itemId) {
  const row = (await planRows()).find((entry) => entry.itemId === itemId)
  assert.ok(row, `plan item ${itemId} exists in the copied project`)
  const got = await state.get(row.id)
  return { row, fm: got.frontmatter, body: got.body }
}
async function previewCommit(parsedItems) {
  const current = await currentPlanItems(state, initiative)
  const preview = await planPreviewItems(state, current, parsedItems, initiative)
  const committed = { items: { written: [], refused: [], unapproved: [], unchanged: [] } }
  await commitPlanItems({ state, currentPlans: current, parsed: { items: parsedItems }, added: preview.added, changed: preview.changed, committed, initiative })
  return { preview, committed }
}

// 1. Compatible read of the old format writes nothing.
const h02 = await itemOf('H02')
assert.ok(sameTree(hashTree(stateDir), originalHashes), 'reading the old format wrote files')
assert.equal(h02.fm.section, undefined, 'the old item has no section field yet')

// 2. Absent status does not approve; preview writes nothing.
const beforeStatus = hashTree(stateDir)
const noStatusItem = { id: 'H98', title: 'Без статуса', body: 'Тело' }
const currentStatus = await currentPlanItems(state, initiative)
const statusPreview = await planPreviewItems(state, currentStatus, [noStatusItem], initiative)
assert.equal(statusPreview.added.length, 1, 'the item without a status is previewed')
assert.notEqual(statusPreview.added[0].status, 'approved', 'a plan item without a status field must not be approved by default')
assert.ok(sameTree(hashTree(stateDir), beforeStatus), 'the preview wrote before the owner confirmed')

// 3. A rejected item does not come back when the parsed item omits status.
const rejected = await state.update(h02.row.id, { expectedRevision: h02.fm.revision, origin: 'human', status: 'rejected' })
assert.notEqual(rejected?.ok, false, `the owner could mark the item rejected: ${JSON.stringify(rejected)}`)
await previewCommit([{ id: 'H02', title: h02.fm.title, body: h02.body, links: (h02.fm.links ?? []).map((l) => ({ kind: l.kind, id: l.id })) }])
const afterRejected = await itemOf('H02')
assert.equal(afterRejected.fm.status, 'rejected', 'a rejected item must not be revived by an item without a status field')

// 4. An absent field does not clear the stored value or the links.
const target = await itemOf('H01')
assert.ok(Array.isArray(target.fm.links) && target.fm.links.length > 0, 'the fixture item H01 has links')
const beforeClear = { title: target.fm.title, body: target.body, links: target.fm.links.map((l) => `${l.kind}:${l.id}`).sort(), completionCondition: target.fm.completionCondition }
await previewCommit([{ id: 'H01', status: 'approved' }])
const afterClear = await itemOf('H01')
assert.equal(afterClear.fm.title, beforeClear.title, 'an absent title must not replace the stored title')
assert.equal(afterClear.body, beforeClear.body, 'an absent body must not clear the stored body')
assert.deepEqual((afterClear.fm.links ?? []).map((l) => `${l.kind}:${l.id}`).sort(), beforeClear.links, 'absent links must not remove the stored links')
assert.equal(afterClear.fm.completionCondition, beforeClear.completionCondition, 'an absent completionCondition must not clear the stored one')

// 5. An absent item is not deleted; an unchanged item is not written again.
const remaining = await planRows()
const keep = remaining.find((row) => row.itemId !== 'H01' && row.itemId !== 'H02' && row.status !== 'rejected')
assert.ok(keep, 'there is another plan item to keep')
const beforeKeep = hashTree(stateDir)
const { preview: keepPreview, committed: keepCommitted } = await previewCommit([])
assert.ok(keepPreview.removed.some((row) => row.id === keep.itemId), 'the omitted item is shown as removed in the preview, not silently dropped')
const afterKeep = await planRows()
assert.ok(afterKeep.some((row) => row.id === keep.id), 'an omitted plan item must not be deleted')
assert.ok(afterKeep.some((row) => row.itemId === 'H02'), 'the other omitted items stay in the ledger')
assert.equal(keepCommitted.items.written.length, 0, 'an unchanged item is not written again')
assert.ok(sameTree(hashTree(stateDir), beforeKeep), 'the commit without changes wrote files')

console.log(JSON.stringify({ ok: true, check: 'h02-compat', copied: dir, oldPlanItems: (await planRows()).length, absentStatus: statusPreview.added[0].status, rejectedKept: afterRejected.fm.status, absentFieldsKept: true, omittedItemKept: keep.id }))
