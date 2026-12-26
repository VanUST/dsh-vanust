/*
PURPOSE
  H02 AC-2 and R-H07 AC-1/AC-2/AC-3 acceptance: plan sections are a derived union of items by
  section; order is separate from dependsOn; 5 and 50 requirements do not duplicate linked rows;
  a dependency cycle is shown in full; the owner sees the path from the initiative (замысел) to
  semantic sections and execution items; an empty plan is not replaced by the initiative rows.
INPUTS
  plugins/project-state/lib/views-plan-rows.mjs (planProjection) and synthetic project records.
OUTPUTS
  exit 0 with ok lines when the behaviour holds, exit 1 with the first failed expectation.
KEYWORDS  H02, section, dependsOn, order, cycle, empty plan, 5 and 50 requirements, AC-1, AC-2, AC-3, R-H07
*/
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { planProjection } from '../../../plugins/project-state/lib/views-plan-rows.mjs'

const options = { complete: true, generatedAt: '2026-12-16T00:00:00.000Z', inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [] }
function requirementsOf(count) {
  return Array.from({ length: count }, (_, i) => ({ id: `R-${String(i + 1).padStart(2, '0')}`, text: `Requirement ${i + 1}`, status: 'unverified', tier: 'must', criteria: [] }))
}
function projectOf(count, plans) {
  const requirements = requirementsOf(count)
  const initiative = { id: 'rec', title: 'Record', status: 'ready', requirements, trace: [] }
  const model = {
    reqs: requirements.map((r, i) => ({ id: `REQ-${String(i + 1).padStart(3, '0')}`, title: r.text, status: 'unverified', criteria: [], analysisRef: { initiative: 'rec', requirementId: r.id } })),
    tasks: [], decisions: [], plans,
  }
  return { initiative, model }
}

// 1. 5 and 50 requirements: linked records are not duplicated.
for (const count of [5, 50]) {
  const plans = Array.from({ length: count }, (_, i) => ({
    id: `PLAN-${String(i + 1).padStart(3, '0')}`, title: `Item ${i + 1}`, status: 'approved', order: i + 1,
    recordId: 'rec', itemId: `H${String(i + 1).padStart(2, '0')}`, section: i % 2 === 0 ? 'Первая' : 'Вторая',
    links: [{ kind: 'req', id: `REQ-${String(i + 1).padStart(3, '0')}` }],
  }))
  const { initiative, model } = projectOf(count, plans)
  const plan = planProjection([initiative], model, [], options)
  assert.equal(plan.items.length, count, `the plan has one item per plan record at ${count} requirements`)
  assert.equal(new Set(plan.items.map((item) => item.id)).size, count, `plan item ids are unique at ${count} requirements`)
  let occurrences = 0
  for (const item of plan.items) {
    assert.equal(typeof item.section, 'string', `item ${item.id} keeps its section`)
    assert.ok(Array.isArray(item.requirements), `item ${item.id} has a requirements list`)
    const ids = item.requirements.map((row) => row.id)
    assert.equal(new Set(ids).size, ids.length, `item ${item.id} lists a requirement twice`)
    occurrences += ids.length
  }
  assert.equal(occurrences, count, `linked requirement rows are not duplicated at ${count} requirements`)
  assert.equal(new Set(plan.items.flatMap((item) => item.requirements.map((row) => row.id))).size, count, `every requirement is linked once at ${count}`)
  assert.ok(Array.isArray(plan.sections), 'the plan has a derived sections list')
  const sections = plan.sections
  assert.equal(sections.length, 2, 'two section names form two derived sections')
  const byName = new Map(sections.map((s) => [s.section, s.items]))
  assert.deepEqual([...byName.keys()].sort(), ['Вторая', 'Первая'], 'sections are named by their section field')
  const first = byName.get('Первая')
  const second = byName.get('Вторая')
  assert.equal(first.length, Math.ceil(count / 2), 'the first section contains its items')
  assert.equal(second.length, Math.floor(count / 2), 'the second section contains its items')
  assert.equal(new Set([...first, ...second]).size, count, 'a section lists every item once')
  assert.equal([...first, ...second].map((id) => plan.items.find((item) => item.id === id).order).length, count, 'section item ids resolve to plan items')

  // 1b. R-H07 AC-3: the owner sees the path from the initiative (замысел) to the semantic
  // sections and execution items, and the path does not duplicate linked records at 5 or 50.
  assert.ok(Array.isArray(plan.initiatives), 'the plan shows the initiatives (the idea)')
  assert.equal(plan.initiatives.length, 1, 'the plan shows one initiative')
  const shown = plan.initiatives[0]
  assert.equal(shown.id, 'rec', 'the initiative keeps its recordId')
  assert.equal(shown.title, 'Record', 'the initiative keeps its title')
  const ideaRequirements = shown.groups.flatMap((group) => group.requirements ?? [])
  const ideaReqIds = ideaRequirements.map((row) => row.reqId ?? row.id)
  assert.equal(new Set(ideaReqIds).size, count, `the initiative shows every requirement once at ${count}`)
  const expectedReqIds = Array.from({ length: count }, (_, i) => `REQ-${String(i + 1).padStart(3, '0')}`).sort()
  assert.deepEqual([...ideaReqIds].sort(), expectedReqIds, `the initiative shows the model requirements at ${count}`)
  for (const section of sections) {
    assert.equal(section.recordId, 'rec', `section ${section.section} belongs to the initiative`)
    for (const id of section.items) {
      const item = plan.items.find((row) => row.id === id)
      assert.equal(item.recordId, 'rec', `execution item ${id} belongs to the initiative`)
      assert.equal(item.section, section.section, `execution item ${id} sits in its semantic section`)
      assert.equal(typeof item.itemId, 'string', `execution item ${id} keeps its itemId`)
      for (const linked of item.requirements) {
        assert.equal(linked.recordId, 'rec', `requirement ${linked.id} belongs to the initiative`)
        assert.ok(ideaReqIds.includes(linked.reqId ?? linked.id), `requirement ${linked.id} is visible under the initiative`)
      }
    }
  }
  const sectionItems = sections.flatMap((section) => section.items)
  assert.equal(new Set(sectionItems).size, count, `every execution item appears under one section at ${count}`)
  assert.equal(new Set(plan.items.map((item) => item.id)).size, count, `the idea reaches every execution item once at ${count}`)
}

// 2. order is separate from dependsOn; a cycle is shown in full; unknown and self references are shown.
{
  const plans = [
    { id: 'PLAN-010', title: 'A', status: 'approved', order: 10, itemId: 'A', recordId: 'rec', dependsOn: ['B'], links: [] },
    { id: 'PLAN-020', title: 'B', status: 'approved', order: 20, itemId: 'B', recordId: 'rec', dependsOn: ['A'], links: [] },
    { id: 'PLAN-030', title: 'C', status: 'approved', order: 30, itemId: 'C', recordId: 'rec', dependsOn: ['A'], links: [] },
    { id: 'PLAN-040', title: 'D', status: 'approved', order: 40, itemId: 'D', recordId: 'rec', dependsOn: [], links: [] },
    { id: 'PLAN-050', title: 'E', status: 'approved', order: 50, itemId: 'E', recordId: 'rec', dependsOn: ['NOPE'], links: [] },
    { id: 'PLAN-060', title: 'F', status: 'approved', order: 60, itemId: 'F', recordId: 'rec', dependsOn: ['F'], links: [] },
  ]
  const { initiative, model } = projectOf(1, plans)
  const plan = planProjection([initiative], model, [], options)
  assert.deepEqual(plan.items.map((item) => item.itemId ?? item.id), ['A', 'B', 'C', 'D', 'E', 'F'], 'items follow order, not dependency direction')
  const a = plan.items.find((item) => (item.itemId ?? item.id) === 'A')
  assert.deepEqual(a.dependsOn, ['B'], 'dependsOn is kept apart from order')
  assert.ok(Array.isArray(plan.cycles), 'the plan reports dependency cycles')
  const cycle = plan.cycles.find((entry) => {
    const ids = Array.isArray(entry) ? entry : (entry.items ?? entry.cycle ?? [])
    return ids.includes('A') && ids.includes('B')
  })
  assert.ok(cycle, 'the A -> B -> A cycle is shown with both participants')
  const cycleIds = Array.isArray(cycle) ? cycle : (cycle.items ?? cycle.cycle ?? [])
  assert.ok(cycleIds.includes('A') && cycleIds.includes('B'), 'the cycle names every participant')
  const selfShown = plan.cycles.some((entry) => { const ids = Array.isArray(entry) ? entry : (entry.items ?? entry.cycle ?? []); return ids.length === 1 && ids[0] === 'F' })
    || (plan.unresolvedDependencies ?? []).some((entry) => (entry.itemId ?? entry.item) === 'F')
  assert.ok(selfShown, 'a reference to itself is reported')
  const unknownShown = (plan.unresolvedDependencies ?? []).some((entry) => (entry.itemId ?? entry.item) === 'E' && (entry.dependsOn ?? entry.missing ?? []).includes('NOPE'))
  assert.ok(unknownShown, 'an unknown dependency is reported with its item and target')
  const c = plan.items.find((item) => (item.itemId ?? item.id) === 'C')
  assert.deepEqual(c.dependsOn, ['A'], 'a dependent item keeps its dependency on the cycle participant')
}

// 3. An empty plan is empty, not the initiative's requirements.
{
  const { initiative, model } = projectOf(3, [])
  const plan = planProjection([initiative], model, [], options)
  assert.equal(plan.items.length, 0, 'an empty plan has no items; it is not replaced by the initiative rows')
  assert.ok(!plan.items.some((item) => item.source === 'initiative'), 'no fallback initiative item is drawn')
}

console.log(JSON.stringify({ ok: true, check: 'h02-model', counts: [5, 50], sections: 'derived by section', cycles: 'shown with participants', path: 'initiative -> requirements -> sections -> items', emptyPlan: 'items: []' }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
