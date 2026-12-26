/*
PROOF: document intake keeps stored plan links when the document omits the links field and clears them only on an explicit empty list.
Behavior: parseDocument leaves links undefined when no link field is present; links: [] is an explicit empty list; planPreviewItems/commitPlanItems do not unlink stored links for an absent field and unlink them for an explicit empty list.
Fails when: an absent links field becomes [] and erases saved links, or an explicit [] stops clearing them.
Production path: scripts/lib/plan/intake.mjs (parseDocument), scripts/lib/plan/intake-plan.mjs (planPreviewItems, commitPlanItems).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDocument } from './intake.mjs'
import { planPreviewItems, commitPlanItems } from './intake-plan.mjs'

function fixtureState(calls) {
  return {
    list: async () => ({ ok: true, rows: [] }),
    unlink: async (id, linkId, options) => { calls.push(['unlink', id, linkId, options]); return { ok: true, revision: 2 } },
    link: async (id, linkId) => { calls.push(['link', id, linkId]); return { ok: true, revision: 3 } },
    update: async (id, patch) => { calls.push(['update', id, patch]); return { ok: true, revision: 4 } },
  }
}
function currentPlans() {
  return new Map([['H01', {
    planId: 'PLAN-001', revision: 1, body: 'Work',
    frontmatter: { id: 'PLAN-001', kind: 'plan', title: 'Work', status: 'approved', order: 1, recordId: 'rec', itemId: 'H01', revision: 1, links: [{ kind: 'req', id: 'REQ-1', hash: 'h' }] },
  }]])
}

test('a document without a links field keeps the stored links', async () => {
  const parsed = parseDocument('### Plan item: Work\nid: H01\nstatus: approved\norder: 1\n')
  const item = parsed.items[0]
  assert.equal(Object.prototype.hasOwnProperty.call(item, 'links'), false, 'an absent links field is not turned into []')
  const calls = []
  const state = fixtureState(calls)
  const plans = currentPlans()
  const preview = await planPreviewItems(state, plans, parsed.items, 'rec')
  assert.deepEqual(preview.changed, [], 'an absent field is not a change')
  await commitPlanItems({ state, currentPlans: plans, parsed, added: preview.added, changed: preview.changed, committed: { items: { written: [], refused: [], unapproved: [], unchanged: [] } }, initiative: 'rec' })
  assert.deepEqual(calls, [], 'the absent links field neither removes nor adds links')
})

test('an explicit empty links list clears the stored links', async () => {
  const parsed = parseDocument('### Plan item: Work\nid: H01\nstatus: approved\norder: 1\nlinks: []\n')
  const item = parsed.items[0]
  assert.deepEqual(item.links, [], 'links: [] is an explicit empty list')
  const calls = []
  const state = fixtureState(calls)
  const plans = currentPlans()
  const preview = await planPreviewItems(state, plans, parsed.items, 'rec')
  assert.ok(preview.changed[0]?.changes.includes('links'), 'the explicit clear is previewed')
  const committed = { items: { written: [], refused: [], unapproved: [], unchanged: [] } }
  await commitPlanItems({ state, currentPlans: plans, parsed, added: preview.added, changed: preview.changed, committed, initiative: 'rec' })
  assert.deepEqual(calls.map((entry) => entry[0]), ['unlink'], 'the stored link is unlinked')
  assert.equal(calls[0][2], 'REQ-1')
})
