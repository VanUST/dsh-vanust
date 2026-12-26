/*
PROOF: the plan projection v2 carries approved and proposed items, groups, anchor and many-to-many links
Behavior: state/views/plan.json schemaVersion 2 emits approved and proposed plan items only, with the
  execution fields and requirement/case/task rows; a rejected item is absent and counted; a
  requirement linked by two items sits under both; the mirror recordId#itemId joins only when the
  item has no req link; groups order batches by their smallest order (an unbatched item is its own
  group); the anchor is the first approved item with a task in flight, else the last approved; plan.md,
  plan.yaml and plan.json carry the same items/groups and two renders are byte-identical.
Fails when: a rejected item is drawn, a proposed item is missing, a mirrored requirement overrides a
  req link, a requirement linked twice is dropped from one item, groups/anchor are wrong, or the
  three outputs disagree or reorder on the same input.
Production path: scripts/ledger/project-state/lib/views-data.mjs (planItemRows), views-plan-rows.mjs
  (planProjection), views-plan-groups.mjs (groups, anchor, counts), views-plan-render.mjs,
  views.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderPlan, renderPlanJson, renderPlanYaml } from '../../../scripts/ledger/project-state/lib/views.mjs'
import { planProjection } from '../../../scripts/ledger/project-state/lib/views-plan-rows.mjs'

const initiatives = [{
  id: 'rec', title: 'Record', status: 'ready',
  requirements: [
    { id: 'R-1', text: 'First requirement.', status: 'unverified', tier: 'must', criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }] },
    { id: 'R-2', text: 'Second requirement.', status: 'proven', tier: 'must', capability: 'cap', criteria: [{ id: 'AC-1', text: 'one' }] },
  ],
  trace: [],
}]
const model = {
  reqs: [
    { id: 'REQ-001', title: 'First req', status: 'unverified', criteria: [{ id: 'AC-1' }, { id: 'AC-2' }], analysisRef: { initiative: 'rec', requirementId: 'R-1' } },
    { id: 'REQ-002', title: 'Second req', status: 'proven', criteria: [{ id: 'AC-1' }], analysisRef: { initiative: 'rec', requirementId: 'R-2' } },
  ],
  tasks: [
    { id: 'TASK-1', title: 'Active', status: 'active', reqId: 'REQ-001' },
    { id: 'TASK-2', title: 'Done', status: 'done', reqId: 'REQ-002' },
  ],
  decisions: [],
  plans: [
    { id: 'PLAN-001', title: 'First', status: 'approved', order: 1, recordId: 'rec', itemId: 'R-1', batchId: 'B-2', verification: 'proof', completionCondition: 'green', stopReasons: ['stop'], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z', links: [{ kind: 'req', id: 'REQ-001' }] },
    { id: 'PLAN-002', title: 'Second', status: 'approved', order: 2, recordId: 'rec', itemId: 'R-2', batchId: 'B-1', links: [{ kind: 'req', id: 'REQ-001' }] },
    { id: 'PLAN-003', title: 'Proposed', status: 'proposed', order: 3, recordId: 'rec', itemId: 'R-2', links: [{ kind: 'req', id: 'REQ-002' }] },
    { id: 'PLAN-004', title: 'Rejected', status: 'rejected', order: 4, recordId: 'rec', itemId: 'R-1', links: [{ kind: 'req', id: 'REQ-001' }] },
    { id: 'PLAN-005', title: 'Mirror', status: 'approved', order: 5, recordId: 'rec', itemId: 'R-2', links: [] },
  ],
}
const cases = [
  { id: 'case-1', reqId: 'REQ-001', status: 'verified' },
  { id: 'case-2', reqId: 'REQ-002', status: 'stale' },
]
const options = { complete: true, generatedAt: '2026-12-06T00:00:00.000Z', inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [] }
const planOf = (recordModel = model, recordCases = cases) => JSON.parse(renderPlanJson(initiatives, recordModel, recordCases, options))

test('plan projection v2 emits approved and proposed items, groups, anchor and link joins', () => {
  const plan = planOf()
  assert.equal(plan.schemaVersion, 2)
  assert.deepEqual(plan.items.map((item) => item.id), ['PLAN-001', 'PLAN-002', 'PLAN-003', 'PLAN-005'])
  assert.deepEqual([plan.counts.approved, plan.counts.proposed, plan.counts.rejected], [3, 1, 1])
  const first = plan.items[0]
  assert.equal(first.status, 'approved')
  assert.equal(first.planned, false)
  assert.equal(first.source, 'plan')
  assert.equal(first.recordId, 'rec')
  assert.equal(first.itemId, 'R-1')
  assert.equal(first.batchId, 'B-2')
  assert.equal(first.verification, 'proof')
  assert.equal(first.completionCondition, 'green')
  assert.deepEqual(first.stopReasons, ['stop'])
  assert.equal(first.createdAt, '2026-12-01T00:00:00.000Z')
  assert.equal(first.updatedAt, '2026-12-02T00:00:00.000Z')
  assert.deepEqual(first.requirements, [{ id: 'REQ-001', reqId: 'REQ-001', recordId: 'rec', itemId: 'R-1', title: 'First req', status: 'unverified', criteria: 2 }])
  assert.deepEqual(first.cases, [{ id: 'case-1', reqId: 'REQ-001', status: 'verified' }])
  assert.deepEqual(first.tasks, [{ id: 'TASK-1', title: 'Active', status: 'active' }])
  assert.deepEqual(first.counts, { requirements: 1, cases: 1, tasks: 1 })
  // A REQ LINK WINS OVER THE MIRROR: PLAN-002 names itemId R-2 but links only REQ-001.
  assert.deepEqual(plan.items[1].requirements.map((row) => row.id), ['REQ-001'])
  // The proposed item is present and carries its own requirement; the rejected item is absent.
  assert.equal(plan.items[2].planned, true)
  assert.deepEqual(plan.items[2].requirements.map((row) => row.id), ['REQ-002'])
  // No req link: the mirror recordId#itemId joins R-2 to REQ-002.
  assert.deepEqual(plan.items[3].requirements.map((row) => [row.id, row.reqId]), [['R-2', 'REQ-002']])
  assert.deepEqual(plan.groups, [
    { batchId: 'B-2', order: 1, items: ['PLAN-001'] },
    { batchId: 'B-1', order: 2, items: ['PLAN-002'] },
    { batchId: '', order: 3, items: ['PLAN-003'] },
    { batchId: '', order: 5, items: ['PLAN-005'] },
  ])
  assert.deepEqual(plan.anchor, { planId: 'PLAN-001', order: 1 })
  const idle = planOf({ ...model, tasks: model.tasks.map((task) => ({ ...task, status: 'done' })) })
  assert.deepEqual(idle.anchor, { planId: 'PLAN-005', order: 5 }, 'the last approved item is the anchor without a task in flight')
  const planned = planOf({ ...model, plans: model.plans.filter((item) => item.status !== 'approved') })
  assert.equal(planned.anchor, null, 'no approved item means no anchor')
})

test('plan items carry their body and name a link whose target is missing', () => {
  const withLink = { ...model, plans: model.plans.map((plan) => plan.id === 'PLAN-001' ? { ...plan, body: 'The item body', links: [...plan.links, { kind: 'test', id: 'TEST-404' }] } : plan) }
  const plan = planOf(withLink)
  assert.equal(plan.items[0].body, 'The item body')
  assert.deepEqual(plan.items[0].unresolvedLinks, [{ kind: 'test', id: 'TEST-404' }])
  assert.deepEqual(plan.items[1].unresolvedLinks, [], 'a resolved link is not reported unresolved')
})

test('plan.md, plan.yaml and plan.json carry one model and rerender byte-identically', () => {
  const json = renderPlanJson(initiatives, model, cases, options)
  const md = renderPlan(initiatives, model, cases)
  const yaml = renderPlanYaml(initiatives, model, cases)
  assert.equal(renderPlanJson(initiatives, model, cases, options), json)
  assert.equal(renderPlan(initiatives, model, cases), md)
  assert.equal(renderPlanYaml(initiatives, model, cases), yaml)
  for (const id of ['PLAN-001', 'PLAN-002', 'PLAN-003', 'PLAN-005']) {
    assert.ok(md.includes(id), 'plan.md lost ' + id)
    assert.ok(yaml.includes(id), 'plan.yaml lost ' + id)
    assert.ok(json.includes(id), 'plan.json lost ' + id)
  }
  assert.equal(md.includes('PLAN-004'), false, 'a rejected item is drawn in plan.md')
  assert.equal(yaml.includes('PLAN-004'), false, 'a rejected item is drawn in plan.yaml')
  assert.match(md, /^## Пункты плана \(4\)$/m)
  assert.match(md, /^### B-2$/m)
  assert.match(md, /^### Без партии$/m)
  assert.match(yaml, /^planItems: 4$/m)
  assert.match(yaml, /^planApproved: 3$/m)
  assert.match(yaml, /^planProposed: 1$/m)
  assert.match(yaml, /^planRejected: 1$/m)
  assert.match(yaml, /^groups:$/m)
})

test('sections and dependencies stay inside one initiative when itemIds repeat', () => {
  const twoInitiatives = [
    { id: 'rec-a', title: 'A', status: 'ready', requirements: [], trace: [] },
    { id: 'rec-b', title: 'B', status: 'ready', requirements: [], trace: [] },
  ]
  const twoModel = {
    reqs: [], tasks: [], decisions: [],
    plans: [
      { id: 'PLAN-001', title: 'A1', status: 'approved', order: 1, recordId: 'rec-a', itemId: 'H1', section: 'Same', dependsOn: ['H2'], links: [] },
      { id: 'PLAN-002', title: 'A2', status: 'approved', order: 2, recordId: 'rec-a', itemId: 'H2', section: 'Same', dependsOn: ['H1'], links: [] },
      { id: 'PLAN-003', title: 'B1', status: 'approved', order: 3, recordId: 'rec-b', itemId: 'H1', section: 'Same', dependsOn: ['NOPE'], links: [] },
      { id: 'PLAN-004', title: 'B2', status: 'approved', order: 4, recordId: 'rec-b', itemId: 'H2', section: 'Same', dependsOn: [], links: [] },
    ],
  }
  const plan = planProjection(twoInitiatives, twoModel, [], options)
  assert.equal(plan.sections.length, 2, 'two initiatives with the same section name form two sections')
  const byRecord = new Map(plan.sections.map((entry) => [entry.recordId, entry]))
  assert.deepEqual(byRecord.get('rec-a').items, ['PLAN-001', 'PLAN-002'])
  assert.deepEqual(byRecord.get('rec-b').items, ['PLAN-003', 'PLAN-004'])
  assert.deepEqual(plan.cycles, [{ recordId: 'rec-a', items: ['H1', 'H2'] }], 'the cycle exists only in rec-a')
  assert.deepEqual(plan.unresolvedDependencies, [{ recordId: 'rec-b', itemId: 'H1', dependsOn: ['NOPE'] }], 'rec-b H1 does not resolve against rec-a H2')
})
