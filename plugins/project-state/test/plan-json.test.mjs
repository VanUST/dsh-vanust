/*
PROOF: the core owns the plan's groups and emits state/views/plan.json beside plan.md and plan.yaml
Behavior: planGroupsOf places every requirement in the FIRST group whose test passes, so an unverified
  requirement in debt is a decision and not "remaining" too, an unverified requirement without debt is
  "remaining", and a status no group names gets its own "other" group - nothing is dropped and nothing
  is listed twice. renderPlanJson builds the machine plan from the same planSections the human plans
  read: initiatives in plan.md order with id/title/order/status, the counters and the six action
  groups, each requirement with id, mirrored reqId, title, status, weight, draft flag, debt, criteria
  and covered counts, each criterion with the case and the accepted run that cover it, every traced
  task on the board, the working task and the evidence state; the plan-wide counters count the
  record's OWN live requirements (drafts included) and name the drafts; the items list joins each
  initiative to its live requirements while the ledger has no plan-item entity; plus the nearest
  deferral, the traced open tasks, the live decisions, and drafts/archived/lost proofs as separate
  lists. regenerateViews writes plan.json next to plan.md and plan.yaml, and an input that could not
  be read makes complete:false with the problems named instead of a smaller plan called complete.
Fails when: a group filters the full list (a requirement twice), a requirement disappears from the
  groups or from the item join, an archived row enters a total, the headcount stops agreeing with the
  record the plan reads, a criterion loses its covering case or accepted run, a traced task vanishes,
  the plan claims a completeness it did not measure, plan.json is not written by regenerateViews, or
  plan.md/plan.yaml stop being exactly their renderers' text.
Production path: plugins/project-state/lib/views.mjs (planSections, PLAN_GROUPS, planGroupsOf,
  planProjection, renderPlanJson, renderViews) and regenerateViews in
  plugins/project-state/lib/core.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../lib/core.mjs'
import { renderPlan, renderPlanJson, renderPlanYaml, renderViews } from '../lib/views.mjs'

const clock = () => '2026-12-06T00:00:00.000Z'

/**
 * ONE ANALYSIS RECORD THAT MEETS EVERY GROUP, plus a draft, an auto-archived row and a status the
 * grouping rule does not name. R-1 is both in debt and unverified - the row the old client listed in
 * "Нужно решение" AND "Осталось"; R-11 is proven without a capability; R-12 is proven but its only
 * case fell.
 */
function initiative() {
  return {
    id: 'init-plan',
    title: 'Инициатива плана',
    status: 'ready',
    createdAt: '2026-12-01T00:00:00.000Z',
    requirements: [
      { id: 'R-1', text: 'В долге и не подтверждено. Второе предложение текста.', kind: 'FR', status: 'unverified', tier: 'must', criteria: [{ id: 'AC-1', text: 'первое' }, { id: 'AC-2', text: 'второе' }] },
      { id: 'R-2', text: 'Нарушено. Нужно решение.', kind: 'FR', status: 'violated', tier: 'must' },
      { id: 'R-3', text: 'Отложено до срока.', kind: 'FR', status: 'deferred', expiresAt: '2027-03-01T00:00:00.000Z' },
      { id: 'R-4', text: 'Подтверждено с возможностью.', kind: 'FR', status: 'proven', tier: 'must', capability: 'owner sees the plan' },
      { id: 'R-5', text: 'Снято владельцем.', kind: 'FR', status: 'withdrawn' },
      { id: 'R-6', text: 'Бэклог без долга.', kind: 'FR', status: 'unverified', tier: 'backlog' },
      { id: 'R-7', text: 'Осталось без долга.', kind: 'FR', status: 'unverified', tier: 'normal' },
      { id: 'R-8', text: 'Статус, которого нет в правиле.', kind: 'FR', status: 'mystery' },
      { id: 'R-9', text: 'Черновик приёма.', kind: 'FR', status: 'unverified', draft: true },
      { id: 'R-10', text: 'Автоархив.', kind: 'FR', status: 'unverified', archivedAt: '2026-11-01T00:00:00.000Z', archiveReason: 'старое' },
      { id: 'R-11', text: 'Подтверждено без возможности.', kind: 'FR', status: 'proven', tier: 'must' },
      { id: 'R-12', text: 'Подтверждено, но кейс упал.', kind: 'FR', status: 'proven', tier: 'must', capability: 'still here' },
    ],
    trace: [{ requirementId: 'R-1', tasks: [{ taskId: 'TASK-1', evidence: [] }, { taskId: 'TASK-9', evidence: [] }] }],
  }
}

/** The journal model: one REQ mirror for R-1, one open traced task, one closed one, one decision. */
function model() {
  return {
    reqs: [{ id: 'REQ-001', title: 'Зеркало R-1', status: 'unverified', analysisRef: { initiative: 'init-plan', requirementId: 'R-1' }, tasks: [], tests: [], decisions: [] }],
    tasks: [
      { id: 'TASK-1', title: 'Работа по R-1', status: 'active' },
      { id: 'TASK-9', title: 'Закрытая работа', status: 'done' },
      { id: 'TASK-2', title: 'Работа без требования', status: 'open' },
    ],
    decisions: [{ id: 'DEC-1', title: 'Сначала план', status: 'accepted', links: [{ kind: 'req', id: 'REQ-001' }] }],
    tests: [],
  }
}

/** The case library: one standing case covers AC-1 of R-1; R-2 and R-12 each lost their case. */
function cases() {
  return [
    { id: 'case-1', reqId: 'REQ-001', status: 'verified', coveredCriterionIds: ['AC-1'], updatedAt: '2026-12-05T00:00:00.000Z', lastVerified: { runId: 'run-1', exitCode: 0 } },
    { id: 'case-2', reqId: 'R-2', status: 'stale', coveredCriterionIds: [], updatedAt: '2026-12-04T00:00:00.000Z' },
    { id: 'case-3', reqId: 'R-12', status: 'stale', coveredCriterionIds: [], updatedAt: '2026-12-03T00:00:00.000Z' },
  ]
}

/** The Analysis Record's debt answer: R-1 owes proof; nothing else is in debt. */
const DEBT = {
  ok: true,
  count: 1,
  threshold: 10,
  items: [{ initiative: 'init-plan', requirementId: 'R-1', text: 'В долге', createdAt: '2026-12-01T00:00:00.000Z', status: 'unverified', tier: 'must' }],
  nextExpiry: '2027-03-01T00:00:00.000Z',
}

function planOf(overrides = {}) {
  return JSON.parse(renderPlanJson([initiative()], model(), cases(), {
    complete: true,
    generatedAt: clock(),
    inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) },
    problems: [],
    debt: DEBT,
    ...overrides,
  }))
}

const idsIn = (group) => group.requirements.map((requirement) => requirement.id).sort()

test('every requirement sits in exactly one group, the first that matches', () => {
  const plan = planOf()
  const entry = plan.initiatives[0]
  const group = (id) => entry.groups.find((candidate) => candidate.id === id)
  // The group list is fixed and ordered: a reader draws it without guessing.
  assert.deepEqual(entry.groups.map((candidate) => candidate.id), ['decision', 'deferred', 'proven', 'closed', 'backlog', 'remaining', 'other'])
  assert.deepEqual(idsIn(group('decision')), ['R-1', 'R-2'], 'in debt or violated is a decision')
  assert.deepEqual(idsIn(group('deferred')), ['R-3'])
  assert.deepEqual(idsIn(group('proven')), ['R-11', 'R-12', 'R-4'])
  assert.deepEqual(idsIn(group('closed')), ['R-5'])
  assert.deepEqual(idsIn(group('backlog')), ['R-6'])
  assert.deepEqual(idsIn(group('remaining')), ['R-7'])
  assert.deepEqual(idsIn(group('other')), ['R-8'], 'a status the rule does not name is its own group')

  // THE ROW THE OLD CLIENT LISTED TWICE is in the decision group only.
  assert.equal(idsIn(group('remaining')).includes('R-1'), false, 'R-1 is not listed in two groups')
  // NOTHING IS LOST OR DUPLICATED IN THE WORK GROUPS: every non-draft requirement once; the draft
  // and the archived row are not work. The plan's headcount is the RECORD's, so it names them too.
  const listed = entry.groups.flatMap((candidate) => candidate.requirements.map((requirement) => requirement.id))
  assert.deepEqual([...listed].sort(), ['R-1', 'R-11', 'R-12', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'R-7', 'R-8'].sort())
  assert.equal(new Set(listed).size, listed.length, 'no requirement appears twice')
  assert.equal(plan.counts.requirements, 11, 'the record holds eleven live requirements: these ten and one draft')
  assert.equal(plan.counts.drafts, 1)
  assert.equal(listed.length, plan.counts.requirements - plan.counts.drafts)
})

test('the plan carries the counters, the deferral, open tasks and decisions, with drafts apart', () => {
  const plan = planOf()
  assert.deepEqual(plan.counts, {
    // THE RECORD'S OWN HEADCOUNT, drafts included: the old plan counted only the work rows and said
    // "0 requirements" over a record that held them; the draft is counted here and named separately.
    requirements: 11,
    drafts: 1,
    confirmed: 1,
    inDebt: 1,
    proven: 3,
    unverified: 4,
    violated: 1,
    deferred: 1,
    backlog: 1,
    closed: 1, approved: 0, proposed: 0, rejected: 0,
    nearestDeferral: { initiative: 'init-plan', requirementId: 'R-3', expiresAt: '2027-03-01T00:00:00.000Z' },
  })
  // DRAFTS AND THE AUTO-ARCHIVE ARE LISTS, NOT TOTALS.
  assert.deepEqual(plan.drafts.map((draft) => draft.id), ['R-9'])
  assert.deepEqual(plan.archived.map((archived) => archived.id), ['R-10'])
  // OPEN TASKS COME FROM THE TRACE: a closed task and an untraced task are not plan work.
  assert.deepEqual(plan.openTasks, [{ initiative: 'init-plan', id: 'TASK-1', title: 'Работа по R-1', status: 'active' }])
  assert.deepEqual(plan.initiatives[0].openTasks.map((task) => task.id), ['TASK-1'])
  assert.deepEqual(plan.decisions, [{ id: 'DEC-1', title: 'Сначала план', status: 'accepted', initiative: 'init-plan' }])
  // The two derived lists the human plan names stay machine-readable too.
  assert.deepEqual(plan.provenWithoutCapability, [{ initiative: 'init-plan', requirementId: 'R-11' }])
  assert.deepEqual(plan.withoutProof.map((entry) => ({ initiative: entry.initiative, requirementId: entry.requirementId })), [{ initiative: 'init-plan', requirementId: 'R-12' }])
  // THE INITIATIVE ORDER IS plan.md's ORDER, numbered for a reader.
  assert.equal(plan.initiatives[0].id, 'init-plan')
  assert.equal(plan.initiatives[0].order, 0)
  assert.equal(plan.initiatives[0].title, 'Инициатива плана')
  assert.equal(plan.initiatives[0].status, 'ready')
  assert.equal(plan.initiatives[0].counts.confirmed, 1)
})

test('a requirement row carries the REQ it mirrors, its proof and its working task', () => {
  const plan = planOf()
  const row = (id) => plan.initiatives[0].groups.flatMap((group) => group.requirements).find((requirement) => requirement.id === id)
  const first = row('R-1')
  assert.equal(first.reqId, 'REQ-001', 'the mirror id comes from the REQ analysisRef')
  assert.equal(first.title, 'В долге и не подтверждено.', 'the first sentence, cut once')
  assert.equal(first.status, 'unverified')
  assert.equal(first.tier, 'must')
  assert.equal(first.debt, true)
  assert.equal(first.criteria, 2)
  assert.equal(first.covered, 1, 'only the standing case counts, and only the criteria the row declares')
  assert.deepEqual(first.workingTask, { id: 'TASK-1', title: 'Работа по R-1', status: 'active' })
  assert.equal(first.evidence.state, 'standing')
  assert.equal(first.draft, false)
  assert.deepEqual(first.evidence.verified, ['case-1'])
  assert.deepEqual(first.evidence.coveredCriterionIds, ['AC-1'])
  // EACH CRITERION NAMES THE CASE AND THE ACCEPTED RUN THAT COVER IT; an uncovered one stays empty.
  assert.deepEqual(first.evidence.criteria, [
    { id: 'AC-1', text: 'первое', covered: true, case: 'case-1', run: 'run-1' },
    { id: 'AC-2', text: 'второе', covered: false, case: '', run: '' },
  ])
  // EVERY TRACED TASK THE BOARD STILL HAS, open or closed: the row says what executes the requirement.
  assert.deepEqual(first.tasks, [
    { id: 'TASK-1', title: 'Работа по R-1', status: 'active' },
    { id: 'TASK-9', title: 'Закрытая работа', status: 'done' },
  ])
  // A requirement whose only case fell says so, and a requirement with no case says that too.
  assert.equal(row('R-2').evidence.state, 'failed')
  assert.deepEqual(row('R-2').evidence.failed.map((entry) => entry.id), ['case-2'])
  assert.equal(row('R-4').evidence.state, 'none')
  assert.equal(row('R-4').reqId, null)
  // The tier defaults to normal, the status reads planned as unverified: the panel's existing rules.
  assert.equal(row('R-8').tier, 'normal')
})

test('renderViews adds plan.json without moving plan.md or plan.yaml', () => {
  const plan = [initiative()]
  const request = {
    plan,
    cases: cases(),
    generatedAt: clock(),
    planComplete: true,
    planInputs: { analysis: 'a', cases: 'b', mirrors: 'c' },
    debt: DEBT,
  }
  const files = renderViews(model(), request)
  // plan.md is EXACTLY the renderer that wrote it before plan.json existed, on the same inputs.
  assert.equal(files['plan.md'], renderPlan(plan, model(), cases()))
  assert.equal(files['plan.json'], renderPlanJson(plan, model(), cases(), {
    complete: true,
    generatedAt: clock(),
    inputs: request.planInputs,
    problems: [],
    debt: DEBT,
  }))
  // The sections a reader depends on are still there.
  assert.match(files['plan.md'], /^# План: инициативы журнала$/m)
  assert.match(files['plan.md'], /^Инициатив: 1; с открытыми задачами: 1; с несделанными требованиями: 1\.$/m)
  assert.match(files['plan.md'], /^\| init-plan — Инициатива плана \| ready \| 1 из 10 \|/m)
  assert.match(files['plan.md'], /^## Черновики требований \(1\)$/m)
  assert.match(files['plan.md'], /^## Автоархив требований \(1\)$/m)
  assert.match(files['plan.md'], /^## Требования без доказательства \(1\)$/m)
  assert.match(files['plan.md'], /^## Proven без возможности \(capability\) \(1\)$/m)
  assert.match(files['plan.md'], /^## Решения \(1\)$/m)
  assert.match(files['plan.md'], /^## Открытые задачи инициатив \(1 инициатив, 1 задач\)$/m)
  // plan.yaml keeps the compact shape the state feed reads.
  const yaml = renderPlanYaml(plan, model(), cases())
  assert.match(yaml, /^schemaVersion: 1$/m)
  assert.match(yaml, /^initiativesWithOpenWork: 1$/m)
  assert.match(yaml, /^    confirmed: 1$/m)
  assert.match(yaml, /^    requirements: 10$/m)
  assert.match(yaml, /^    openTasks: \["TASK-1"\]$/m)
})

test('regenerateViews writes plan.json beside plan.md and plan.yaml, and a broken input is named', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'project-state-plan-json-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const record = {
    id: 'init-live',
    title: 'Живой план',
    status: 'ready',
    requirements: [
      { id: 'R-1', text: 'Не подтверждено и в долге.', kind: 'FR', status: 'unverified', tier: 'must' },
      { id: 'R-2', text: 'Подтверждено.', kind: 'FR', status: 'proven', tier: 'must', capability: 'visible' },
      { id: 'R-3', text: 'Отложено.', kind: 'FR', status: 'deferred', expiresAt: '2027-01-01T00:00:00.000Z' },
    ],
  }
  await writeFile(join(cwd, 'docs', 'analysis', 'init-live.json'), JSON.stringify(record, null, 2))
  const state = createStateService({ cwd, now: clock })
  // The service starts one generation when it is created; awaiting its ready promise keeps this
  // explicit regeneration from racing the seq-counter rename that pass performs on Windows.
  await state.ready
  const first = await state.regenerateViews()
  assert.equal(first.ok, true, JSON.stringify(first))
  assert.ok(first.files.includes('plan.json'), JSON.stringify(first.files))
  const text = await readFile(join(cwd, 'state', 'views', 'plan.json'), 'utf8')
  const plan = JSON.parse(text)
  assert.equal(plan.schemaVersion, 2)
  assert.equal(plan.complete, true)
  assert.equal(plan.generatedAt, clock())
  assert.equal(plan.initiatives.length, 1)
  const listed = plan.initiatives[0].groups.flatMap((group) => group.requirements.map((requirement) => requirement.id))
  assert.deepEqual([...listed].sort(), ['R-1', 'R-2', 'R-3'])
  assert.equal(new Set(listed).size, listed.length)
  // NO ANALYSIS RECORD IS MOUNTED HERE: the debt is unknown, never reported as zero.
  assert.equal(plan.counts.inDebt, null)
  assert.equal(plan.initiatives[0].counts.inDebt, null)
  assert.equal(plan.initiatives[0].groups.flatMap((group) => group.requirements).every((requirement) => requirement.debt === null), true)
  // The same pass still wrote the two human plan files, and a second pass writes identical bytes.
  const planMd = await readFile(join(cwd, 'state', 'views', 'plan.md'), 'utf8')
  const planYaml = await readFile(join(cwd, 'state', 'plan.yaml'), 'utf8')
  assert.match(planMd, /^# План: инициативы журнала$/m)
  assert.match(planMd, /init-live — Живой план/)
  assert.match(planYaml, /^schemaVersion: 1$/m)
  await state.regenerateViews()
  assert.equal(await readFile(join(cwd, 'state', 'views', 'plan.json'), 'utf8'), text)
  // AN UNREADABLE ANALYSIS RECORD IS A NAMED PROBLEM, NOT A SMALLER COMPLETE PLAN.
  await writeFile(join(cwd, 'docs', 'analysis', 'broken.json'), '{ "id": ')
  const second = await state.regenerateViews()
  assert.equal(second.ok, true)
  const broken = JSON.parse(await readFile(join(cwd, 'state', 'views', 'plan.json'), 'utf8'))
  assert.equal(broken.complete, false)
  assert.ok(broken.problems.some((problem) => problem.includes('broken.json')), JSON.stringify(broken.problems))
  assert.equal(broken.initiatives.length, 1, 'the readable initiative is still the plan')
  assert.equal(broken.initiatives[0].groups.flatMap((group) => group.requirements).length, 3)
})

test('the real analysis records build a plan with every requirement listed once', async () => {
  const dir = join(process.cwd(), 'docs', 'analysis')
  let names = []
  try { names = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort() } catch { return }
  const records = []
  for (const name of names) {
    try {
      const parsed = JSON.parse(await readFile(join(dir, name), 'utf8'))
      if (parsed !== null && typeof parsed === 'object' && typeof parsed.id === 'string') records.push(parsed)
    } catch {
      // an unreadable record is a read problem (complete:false), not a plan row
    }
  }
  if (records.length === 0) return
  const plan = JSON.parse(renderPlanJson(records, { reqs: [], tasks: [], decisions: [] }, [], { complete: true, generatedAt: clock(), inputs: { analysis: '', cases: '', mirrors: '' }, problems: [] }))
  const expected = []
  for (const record of records) {
    for (const requirement of Array.isArray(record.requirements) ? record.requirements : []) {
      if (requirement === null || typeof requirement !== 'object' || typeof requirement.id !== 'string') continue
      if (requirement.draft === true || requirement.archivedAt !== undefined) continue
      expected.push(String(record.id) + '#' + requirement.id)
    }
  }
  const listed = plan.initiatives.flatMap((entry) => entry.groups.flatMap((group) => group.requirements.map((requirement) => entry.id + '#' + requirement.id)))
  const duplicates = listed.filter((id, at) => listed.indexOf(id) !== at)
  assert.deepEqual(duplicates, [], 'a requirement is listed more than once')
  assert.deepEqual([...listed].sort(), [...expected].sort())
  // THE HEADCOUNT AGREES WITH THE RECORD, NOT WITH THE WORK GROUPS: every live requirement - the
  // draft rows this record keeps too - so a plan over an all-draft record is not reported as empty.
  const live = records.flatMap((record) => (Array.isArray(record.requirements) ? record.requirements : [])
    .filter((requirement) => requirement !== null && typeof requirement === 'object' && requirement.archivedAt === undefined)
    .map((requirement) => String(record.id) + '#' + String(requirement.id)))
  assert.equal(plan.counts.requirements, live.length)
  assert.equal(plan.counts.drafts, live.filter((key) => !expected.includes(key)).length)
  // THE ITEM JOIN carries every live requirement with its criteria and tasks; with no plan-item
  // entity in the ledger an initiative stands in for one and says so.
  assert.equal(plan.items.length, plan.initiatives.length)
  for (const item of plan.items) {
    assert.equal(item.source, 'initiative')
    assert.equal(item.requirements.length, item.counts.requirements)
    for (const requirement of item.requirements) {
      assert.equal(requirement.criteria, requirement.evidence.criteria.length)
      assert.equal(requirement.evidence.criteria.filter((criterion) => criterion.covered).length, requirement.covered)
    }
  }
  assert.equal(plan.initiatives.length, records.length)
  // Every initiative is drawable from this file alone: an id, a title and at least the six groups.
  for (const entry of plan.initiatives) {
    assert.equal(typeof entry.id, 'string')
    assert.ok(entry.groups.length >= 6, entry.id + ' has no groups')
  }
})
