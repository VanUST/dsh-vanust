/*
PROOF: project-state plan and index projections
Behavior: plan.md and plan.yaml state the initiatives total, the initiatives with open work and
  the unfinished requirements, and every header number equals the list under it; a capability
  plus status proven is a plan item, a proven requirement without a capability is listed under
  "Proven без возможности", and a journal task without a requirement is not listed at all.
  renderIndex() carries the whole initiative title beside the req rows while the plan view keeps
  its cut title and plan.yaml stays inside PLAN_YAML_LIMIT_BYTES.
Fails when: a header number counts one set and the list under it shows another, a proven
  requirement without capability is counted as plan progress, a journal task without a
  requirement is listed in the plan, a title in the index is cut, an index key is lost, or
  plan.yaml grows past its byte cap.
Production path: scripts/ledger/project-state/lib/views.mjs (planSections, renderPlan, renderPlanYaml,
  renderIndex); the state core writes the projections in regenerateViews().
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLAN_INITIATIVE_ROWS, PLAN_TASK_ROWS, PLAN_YAML_LIMIT_BYTES, renderIndex, renderPlan, renderPlanYaml } from '../../../scripts/ledger/project-state/lib/views.mjs'

/*
PROOF: the plan counts proven capabilities and no journal task without a requirement
Behavior: plan.md states the initiatives total, the initiatives with open tasks and the
  initiatives with unfinished requirements; each number equals the length of the list under it.
  A plan item is a requirement with a capability and status proven: a proven requirement without
  a capability is not counted and is listed under "Proven без возможности". The journal's open
  tasks are not listed at all: board.md carries them, and a chore or a closed task does not move
  a plan number. plan.yaml carries the same counts and a capped deficit list, not a total where
  it printed a capped list.
Fails when: a header number counts one set and the list under it shows another, a proven
  requirement without capability is counted as plan progress, a journal task without a
  requirement is listed in the plan, or the two files disagree about the same fact.
Production path: scripts/ledger/project-state/lib/views.mjs (planSections, renderPlan, renderPlanYaml)
  through planSections; the state core writes them in regenerateViews.
*/
test('the plan counters equal the lists under them, in both projections', () => {
  const open = (id, title) => ({ id, title, status: 'active' })
  const initiatives = []
  for (let index = 1; index <= 30; index += 1) {
    const id = 'init-' + String(index).padStart(2, '0')
    initiatives.push({
      id,
      title: 'Initiative ' + index,
      status: 'ready',
      requirements: [
        { id: 'R1', status: 'proven', capability: 'The owner can see initiative ' + index + '.' },
        { id: 'R2', status: 'proven' },
      ],
      // The first two initiatives carry traced open tasks: 1 + 2 = 3 open tasks under initiatives.
      trace: index === 1 ? [{ requirementId: 'R1', tasks: [{ taskId: 'task-a' }] }]
        : index === 2 ? [{ requirementId: 'R1', tasks: [{ taskId: 'task-b' }, { taskId: 'task-c' }] }]
          : [],
    })
  }
  const tasks = [open('task-a', 'A'), open('task-b', 'B'), open('task-c', 'C')]
  // Nine more open tasks that no analysis record traces - the journal's own work.
  for (let index = 1; index <= 9; index += 1) tasks.push(open('task-open-' + index, 'Open ' + index))
  tasks.push({ id: 'task-done', title: 'Done', status: 'done' })

  const plan = renderPlan(initiatives, { tasks })
  const yaml = renderPlanYaml(initiatives, { tasks })
  const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

  // The pre-fix shape this change removes: a header that counts only initiatives while the list
  // below it shows the journal's open tasks. It must be ABSENT from the fixed output.
  if (control === 'expect-pre-fix') {
    assert.doesNotMatch(plan, /## Proven без возможности/)
    assert.doesNotMatch(yaml, /^provenWithoutCapability:/m)
    return
  }

  // ── plan.md: every number in the header is the length of the list under it ──────────────
  const header = /Инициатив: (\d+); с открытыми задачами: (\d+); с несделанными требованиями: (\d+)\./.exec(plan)
  assert.notEqual(header, null, 'the plan.md header no longer states its three counts:\n' + plan.split('\n').slice(0, 8).join('\n'))
  const [, initiativesTotal, initiativeBlocks, withWork] = header.map(Number)
  const lines = plan.split('\n')
  const tableRows = lines.filter((line) => line.startsWith('| ') && !line.startsWith('| Инициатива') && !line.startsWith('|---')).length
  assert.equal(initiativesTotal, tableRows, 'the initiatives total must equal the table rows')
  assert.match(plan, /\| init-01 — Initiative 1 \| ready \| 1 из 2 \| R2 \| task-a \|/, 'a capability+proven is the plan item; the proven requirement without capability is remaining')
  const initiativeHeading = /^## Открытые задачи инициатив \((\d+) инициатив, (\d+) задач\)$/m.exec(plan)
  assert.notEqual(initiativeHeading, null, 'the initiative section no longer names its own counts')
  const sectionStart = lines.findIndex((line) => /^## Открытые задачи инициатив/m.test(line))
  const initiativeSection = lines.slice(sectionStart)
  assert.equal(Number(initiativeHeading[1]), initiativeSection.filter((line) => line.startsWith('### ')).length, 'initiative blocks under the heading')
  assert.equal(Number(initiativeHeading[2]), initiativeSection.filter((line) => line.startsWith('- ')).length, 'tasks listed under the initiatives')
  assert.equal(initiativeBlocks, Number(initiativeHeading[1]), 'the header and the section count the same initiatives')
  assert.equal(initiativeBlocks, 2)
  assert.equal(withWork, 30)
  // The journal's own open tasks are not plan work: the board carries them.
  assert.doesNotMatch(plan, /^## Открытые задачи журнала/m)
  assert.doesNotMatch(plan, /task-open-1/)
  assert.match(plan, /^## Proven без возможности \(capability\) \(30\)$/m)
  assert.match(plan, /^- init-01\/R2$/m)
  assert.match(plan, /^- init-30\/R2$/m)

  // ── plan.yaml: total and listed, per view, with no ambiguous key ────────────────────────
  const value = (key) => {
    const match = new RegExp('^' + key + ': (\\d+)$', 'm').exec(yaml)
    assert.notEqual(match, null, 'plan.yaml lost the counter ' + key)
    return Number(match[1])
  }
  const workIds = (yaml.split(/^work:$/m)[1] ?? '').split(/^provenWithoutCapabilityItems:/m)[0].split('\n').filter((line) => line.startsWith('  - id:')).length
  const deficitIds = (yaml.split(/^provenWithoutCapabilityItems:$/m)[1] ?? '').split(/^decisions:/m)[0].split('\n').filter((line) => line.startsWith('  - id:')).length
  assert.equal(value('initiativesWithOpenWork'), 30, 'initiatives with unfinished work is the total')
  assert.equal(value('initiativesListed'), workIds, 'initiativesListed equals the rows printed under work:')
  assert.equal(value('provenWithoutCapability'), 30, 'the derived deficit total')
  assert.equal(value('provenWithoutCapabilityListed'), deficitIds, 'the deficit list count equals its rows')
  assert.ok(value('initiativesListed') <= PLAN_INITIATIVE_ROWS, 'the list stays inside its row cap')
  assert.ok(value('provenWithoutCapabilityListed') <= PLAN_TASK_ROWS, 'the deficit list stays inside its row cap')
  assert.doesNotMatch(yaml, /^openTasksInJournal:/m, 'the journal task total is gone')
  assert.doesNotMatch(yaml, /^next:/m, 'the journal task list is gone')
  assert.doesNotMatch(yaml, /task-open-1/, 'a journal task without a requirement is not plan work')
  assert.doesNotMatch(yaml, /^initiatives: /m, 'the old ambiguous key is gone')
  assert.doesNotMatch(yaml, /^openTasks: /m, 'the old ambiguous key is gone')

  // ── the two projections count the same facts ───────────────────────────────────────────
  assert.equal(value('initiativesWithOpenWork'), withWork, 'plan.yaml and plan.md agree on the initiatives with work')
})

test('a closed task and a chore do not move the plan numbers; a planned capability is not a plan item', () => {
  const initiative = {
    id: 'init-a',
    title: 'A',
    status: 'active',
    requirements: [
      { id: 'R1', status: 'proven', capability: 'The owner can see the proven capability.' },
      { id: 'R2', status: 'planned', capability: 'The owner can see the planned capability.' },
    ],
    trace: [],
  }
  const plan = renderPlan([initiative], {
    tasks: [
      { id: 'TASK-1', title: 'A closed task', status: 'done' },
      { id: 'TASK-2', title: 'A chore', status: 'active', chore: true, choreReason: 'cleanup' },
    ],
  }, [])
  assert.match(plan, /\| init-a — A \| active \| 1 из 2 \| R2 \| — \|/)
  assert.doesNotMatch(plan, /TASK-1|TASK-2/, 'the plan does not count a closed task or a chore')
})

/*
PROOF: a case that stopped being verified returns its requirement to work in the plan
Behavior: a requirement whose analysis status is confirmed stops counting as confirmed the moment a
  case that names it (through the REQ's analysisRef bridge to the analysis requirement) is stale,
  failing, flaky or superseded; the SAME requirement row moves to "Осталось", the case and the day
  it changed are named under "Требования без доказательства", and plan.yaml lists the initiative
  under work with a lower confirmed count. When the case is verified again the count and both lists
  go back. No requirement row, analysis record or plan row is created by the return, and plan.yaml
  stays inside its 4096-byte budget.
Fails when: a fallen case still counts as proof (the pre-fix shape), the reason is a bare number,
  the return duplicates the initiative row, or the return survives the case going back to verified.
Production path: scripts/ledger/project-state/lib/views.mjs (planSections through renderPlan and
  renderPlanYaml); the state core passes loadCases() into both in regenerateViews().
*/
test('a case that stopped being verified returns its requirement to work', () => {
  const initiative = {
    id: 'init-a',
    title: 'Initiative A',
    status: 'active',
    requirements: [
      { id: 'R1', status: 'proven', capability: 'The owner can see the first capability.' },
      { id: 'R2', status: 'proven', capability: 'The owner can see the second capability.' },
      { id: 'R3', status: 'proven', capability: 'The owner can see the third capability.' },
    ],
    trace: [],
  }
  // The case records name the STATE REQ; the plan names the ANALYSIS requirement. analysisRef is
  // the bridge the derivation reads.
  const model = {
    tasks: [],
    reqs: [
      { id: 'REQ-1', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R1' }, tasks: [], tests: [], decisions: [] },
      { id: 'REQ-2', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R2' }, tasks: [], tests: [], decisions: [] },
      { id: 'REQ-3', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R3' }, tasks: [], tests: [], decisions: [] },
    ],
  }
  // R1 falls; R2 stays verified; R3 has a stale case AND a verified one, so its proof still stands.
  const cases = (status) => [
    { id: 'case-r1', reqId: 'REQ-1', status, updatedAt: '2026-11-29T10:00:00.000Z', runs: [] },
    { id: 'case-r2', reqId: 'REQ-2', status: 'verified', updatedAt: '2026-11-28T10:00:00.000Z', runs: [] },
    { id: 'case-r3a', reqId: 'REQ-3', status: 'stale', updatedAt: '2026-11-27T10:00:00.000Z', runs: [] },
    { id: 'case-r3b', reqId: 'REQ-3', status: 'verified', updatedAt: '2026-11-26T10:00:00.000Z', runs: [] },
  ]

  // ── red: the case fell to stale ─────────────────────────────────────────────────────────────
  const stale = renderPlan([initiative], model, cases('stale'))
  assert.match(stale, /\| init-a — Initiative A \| active \| 2 из 3 \| R1 \| — \|/, 'the returned requirement is not confirmed and is listed as remaining')
  assert.match(stale, /## Требования без доказательства \(1\)/)
  assert.match(stale, /- init-a\/R1: case-r1 — stale, 2026-11-29/, 'the reason names the case and the day')
  assert.doesNotMatch(stale, /- init-a\/R3/, 'a requirement with a verified case beside a fallen one keeps its proof')
  assert.equal((stale.match(/^\| init-a /gm) ?? []).length, 1, 'the return does not duplicate the initiative row')
  const staleYaml = renderPlanYaml([initiative], model, cases('stale'))
  assert.match(staleYaml, /id: "init-a"/, 'the initiative is back in the work list')
  assert.match(staleYaml, /confirmed: 2/)
  assert.ok(Buffer.byteLength(staleYaml, 'utf8') <= PLAN_YAML_LIMIT_BYTES, 'plan.yaml stays inside its byte budget')

  // ── green: the case is verified again ───────────────────────────────────────────────────────
  const verified = renderPlan([initiative], model, cases('verified'))
  assert.match(verified, /\| init-a — Initiative A \| active \| 3 из 3 \| — \| — \|/)
  assert.doesNotMatch(verified, /Требования без доказательства/)
  const verifiedYaml = renderPlanYaml([initiative], model, cases('verified'))
  assert.match(verifiedYaml, /work: \[\]/, 'an all-confirmed initiative is not in the work list')
  assert.doesNotMatch(verifiedYaml, /id: "init-a"/)

  // A record with no REQ row still names its own fallen case by the analysis id.
  const direct = renderPlan(
    [{ id: 'init-b', title: 'B', status: 'active', requirements: [{ id: 'R9', status: 'proven', capability: 'The owner can see R9.' }], trace: [] }],
    { tasks: [], reqs: [] },
    [{ id: 'case-r9', reqId: 'R9', status: 'failing', updatedAt: '2026-11-29T10:00:00.000Z', runs: [] }],
  )
  assert.match(direct, /- init-b\/R9: case-r9 — failing, 2026-11-29/)
})

/*
PROOF: the state index carries the full initiative title the plan view had to cut
Behavior: renderIndex() lists every analysis record with its WHOLE title beside the req rows, so the
  panel can draw the card without the ellipsis plan.md and plan.yaml use to stay inside their byte
  budgets. The plan view keeps its cut title and its 4096-byte cap; the index keeps every key the
  panel already reads.
Fails when: a title in the index is cut, the index loses an existing key, or plan.yaml grows past
  PLAN_YAML_LIMIT_BYTES for a long title.
Production path: scripts/ledger/project-state/lib/views.mjs (renderIndex through renderViews); the panel
  reads state/views/index.json on its first paint.
*/
test('the index carries the full initiative title while the plan view keeps its cut one', () => {
  const longTitle = 'An initiative title that is far longer than the ninety characters one plan row can spend, so the plan view must cut it with an ellipsis and only the index can carry the whole name'
  const initiatives = [{ id: 'init-a', title: longTitle, status: 'active', requirements: [], trace: [] }]
  const model = { reqs: [], tasks: [], tests: [], decisions: [] }
  const index = JSON.parse(renderIndex(model, { initiatives }))
  assert.equal(index.initiatives.length, 1)
  assert.equal(index.initiatives[0].id, 'init-a')
  assert.equal(index.initiatives[0].title, longTitle, 'the index carries the whole title')
  assert.equal(index.initiatives[0].status, 'active')
  for (const key of ['counts', 'reqs', 'tasks', 'tests', 'decisions']) assert.ok(key in index, 'the existing key ' + key + ' keeps its name')
  // The plan view keeps the cut, which is exactly why the index has to carry the whole one.
  const plan = renderPlan(initiatives, model)
  assert.match(plan, /…/)
  assert.ok(!plan.includes(longTitle), 'the plan view does not carry the whole title')
  const yaml = renderPlanYaml(initiatives, model)
  assert.ok(Buffer.byteLength(yaml, 'utf8') <= PLAN_YAML_LIMIT_BYTES, 'plan.yaml stays inside its byte budget')
})
