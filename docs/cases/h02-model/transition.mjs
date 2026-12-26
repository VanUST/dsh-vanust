/*
PURPOSE
  H02 AC-1 acceptance: on a copy of the existing (old-format) project, preview writes nothing,
  a transfer keeps identifiers, links and history, the repeat creates nothing, and a rollback
  restores the original files and history.
INPUTS
  the tree under test: state/ (old project), docs/analysis/, scripts/lib/plan/intake-plan.mjs,
  plugins/project-state/lib/core.mjs.
OUTPUTS
  exit 0 with ok lines when the behaviour holds, exit 1 with the first failed expectation.
KEYWORDS  H02, transfer, repeat, rollback, old project, links, anchors
*/
import assert from 'node:assert/strict'
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixture, hashTree, sameTree } from './fixture.mjs'
import { stateFor, currentPlanItems, planPreviewItems, commitPlanItems } from '../../../scripts/lib/plan/intake-plan.mjs'

const { dir, stateDir, originalState, originalHashes } = makeFixture('h02-transition')
const state = await stateFor(dir)
assert.ok(state, 'the project state core is available for the copied project')
const initiative = 'harness-evolution'

// 1. Compatible read of the old project writes nothing.
const plansBefore = await state.list('plan')
assert.ok(Array.isArray(plansBefore?.rows) && plansBefore.rows.length > 0, 'the old project has plan items')
for (const row of plansBefore.rows) await state.get(row.id)
assert.ok(sameTree(hashTree(stateDir), originalHashes), 'reading the old project changed files on disk')
const oldIds = plansBefore.rows.map((row) => row.id).sort()

// 2. Preview of a new item with the new fields writes nothing before the owner confirms.
const parsedItem = {
  id: 'H99', title: 'Переход H99', body: 'Тело нового пункта', status: 'approved', order: 990,
  links: [{ kind: 'req', id: 'REQ-047' }], section: 'Проверка перехода', dependsOn: ['H02'],
}
const parsed = { items: [parsedItem], requirements: [], cases: [], decisions: [] }
const current = await currentPlanItems(state, initiative)
const preview = await planPreviewItems(state, current, parsed.items, initiative)
assert.ok(preview.added.some((row) => row.id === 'H99'), 'the new item is previewed as added')
assert.ok(sameTree(hashTree(stateDir), originalHashes), 'the preview wrote records before the owner confirmed')

// 3. Transfer through the state core keeps identifiers, links and history.
const committed = { items: { written: [], refused: [], unapproved: [], unchanged: [] } }
await commitPlanItems({ state, currentPlans: current, parsed, added: preview.added, changed: preview.changed, committed, initiative })
assert.equal(committed.items.refused.length, 0, `transfer was refused: ${JSON.stringify(committed.items.refused)}`)
const afterTransfer = await state.list('plan')
const created = afterTransfer.rows.find((row) => row.itemId === 'H99')
assert.ok(created && /^PLAN-\d+$/.test(created.id), 'the transferred item kept a PLAN-nnn identifier')
const got = await state.get(created.id)
const fm = got.frontmatter
assert.equal(fm.recordId, initiative, 'recordId is preserved')
assert.equal(fm.itemId, 'H99', 'itemId is preserved')
assert.equal(fm.section, 'Проверка перехода', 'section is stored on the plan item')
assert.deepEqual(fm.dependsOn, ['H02'], 'dependsOn is stored on the plan item')
assert.equal(fm.order, 990, 'order is preserved')
assert.ok(Array.isArray(fm.links) && fm.links.some((link) => link.kind === 'req' && link.id === 'REQ-047'), 'the REQ link is preserved')
for (const id of oldIds) assert.ok(afterTransfer.rows.some((row) => row.id === id), `the transfer lost the old plan item ${id}`)

// 4. The repeat writes nothing: no records, no events, no revisions.
const beforeRepeat = hashTree(stateDir)
const currentAgain = await currentPlanItems(state, initiative)
const previewAgain = await planPreviewItems(state, currentAgain, parsed.items, initiative)
assert.equal(previewAgain.added.length, 0, 'the repeat previews no added item')
assert.equal(previewAgain.changed.length, 0, 'the repeat previews no changed item')
const repeat = { items: { written: [], refused: [], unapproved: [], unchanged: [] } }
await commitPlanItems({ state, currentPlans: currentAgain, parsed, added: previewAgain.added, changed: previewAgain.changed, committed: repeat, initiative })
assert.ok(sameTree(hashTree(stateDir), beforeRepeat), 'the repeat changed records, events or revisions')
assert.equal((await state.list('plan')).rows.filter((row) => row.itemId === 'H99').length, 1, 'the repeat duplicated the item')

// 5. Rollback restores the original files and history; the old reader sees the old project again.
rmSync(stateDir, { recursive: true, force: true })
cpSync(originalState, stateDir, { recursive: true })
assert.ok(sameTree(hashTree(stateDir), originalHashes), 'the rollback did not restore the original state files')
const restored = await stateFor(dir)
const restoredRows = await restored.list('plan')
assert.ok(!restoredRows.rows.some((row) => row.itemId === 'H99'), 'the rollback left the transferred item behind')
assert.deepEqual(restoredRows.rows.map((row) => row.id).sort(), oldIds, 'the rollback changed the original plan identifiers')
assert.ok(sameTree(hashTree(stateDir), originalHashes), 'reading after the rollback wrote files')

console.log(JSON.stringify({ ok: true, check: 'h02-transition', copied: dir, oldPlanItems: oldIds.length, transferred: created.id, newFields: ['section', 'dependsOn'], repeatWritten: repeat.items.written.length, rollback: 'original files and history restored' }))
