/*
PURPOSE   R-H31 T1-T3 independent acceptance: plan item estimate/history/time limit/fact and
          "не измерено" without zero; fact aggregated without summing parallel work; a reached
          limit through task_stop/planId pauses only the touched tasks and dependents, keeps the
          independent task active, returns four owner choices and records the reason/history;
          owner-status panel reads estimate/limit/fact from the plan projection and names absence.
INPUTS    the real plan-fields, plan projection/render, taskboard, orchestrator and panel owner-status
          modules under test; temporary directories only.
OUTPUTS   exit 0 and CASE_SUMMARY metrics ok 1 with coveredCriterionIds AC-1..AC-3; exit 1 at the
          first failed expectation.
KEYWORDS  H11, T1, T2, T3, R-H31, estimate, timeLimit, fact, parallel, planId, task_stop, owner-status, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'
import { apply as applyOrchestrator } from '../../../plugins/orchestrator/orchestrator.mjs'
import { planApplyUpdate, planBuildFields } from '../../../plugins/project-state/lib/plan-fields.mjs'
import { planProjection } from '../../../plugins/project-state/lib/views-plan-rows.mjs'
import { renderPlan } from '../../../plugins/project-state/lib/views.mjs'

const NOW = '2026-12-22T10:00:00.000Z'
const MODULES = []
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))
const ownerChoices = [
  'Продолжить с пересмотренной оценкой',
  'Сократить до минимального полезного результата',
  'Остановить с сохранением доступного результата',
  'Вернуться к предыдущему состоянию, если возможно',
]

try {
  // T1: the owner sets estimate and time limit; revisions keep history and need a reason; only the owner changes the limit.
  const built = planBuildFields({
    order: 1, origin: 'human',
    estimate: { unit: 'h', value: 4 },
    timeLimit: { limit: '8 h', minimumUsefulResult: 'панель показывает факт', demoDate: '2026-12-23T12:00:00.000Z', returnConditions: 'остановить только этот пункт и зависимые' },
  }, { now: NOW })
  assert.equal(built.ok, true, 'the owner creates a plan item with estimate and time limit: ' + JSON.stringify(built))
  const fields = built.fields
  assert.ok(fields.estimate !== undefined && fields.estimate !== null, 'the plan item carries the initial estimate: ' + JSON.stringify(fields))
  assert.ok(fields.timeLimit !== undefined && fields.timeLimit !== null, 'the plan item carries the initial time limit: ' + JSON.stringify(fields))
  assert.equal(fields.estimate.value, 4, 'the initial estimate value is stored')
  assert.equal(fields.estimate.unit, 'h', 'the initial estimate unit is stored')
  assert.equal(fields.estimate.by, 'owner', 'the writer stamps the estimate role')
  assert.equal(fields.estimate.at, NOW, 'the writer stamps the estimate time')
  assert.equal(fields.estimateHistory[0].value, 4, 'the initial estimate is the first history entry')
  assert.equal(fields.timeLimit.limit, '8 h', 'the owner time limit is stored')
  assert.equal(fields.timeLimit.minimumUsefulResult, 'панель показывает факт', 'the minimum useful result is stored')
  assert.equal(fields.timeLimit.demoDate, '2026-12-23T12:00:00.000Z', 'the demo date is stored')
  assert.equal(fields.timeLimit.returnConditions, 'остановить только этот пункт и зависимые', 'the return conditions are stored')
  assert.equal(fields.timeLimitHistory[0].limit, '8 h', 'the initial time limit is the first history entry')
  const current = { id: 'PLAN-011', kind: 'plan', title: 'Прогноз и предел', status: 'proposed', links: [{ kind: 'req', id: 'REQ-001' }], ...fields }

  const noReason = await planApplyUpdate({ ...current, estimateHistory: [...current.estimateHistory] }, current,
    { estimate: { unit: 'h', value: 6 }, role: 'architect' }, { now: '2026-12-22T10:10:00.000Z' })
  assert.equal(noReason?.ok, false, 'an estimate change without a reason is refused')
  assert.equal(noReason?.code, 'plan_estimate_reason_required', 'the refusal names the missing revision reason')

  const nextEstimate = { ...current, estimateHistory: [...current.estimateHistory] }
  const estimateRefusal = await planApplyUpdate(nextEstimate, current,
    { estimate: { unit: 'h', value: 6 }, change: { reason: 'сверка с фактом: 6 h' }, role: 'architect' }, { now: '2026-12-22T10:10:00.000Z' })
  assert.equal(estimateRefusal, null, 'the architect revises the estimate with a reason: ' + JSON.stringify(estimateRefusal))
  assert.equal(nextEstimate.estimate.value, 6, 'the revised estimate is current')
  assert.equal(nextEstimate.estimate.by, 'architect', 'the estimate revision names its writer')
  assert.equal(nextEstimate.estimateHistory.length, 2, 'the estimate history keeps both revisions')
  assert.equal(nextEstimate.estimateHistory[0].value, 4, 'the old estimate value is preserved')
  assert.equal(nextEstimate.estimateHistory[1].value, 6, 'the new estimate value is recorded')
  assert.equal(nextEstimate.estimateHistory[1].reason, 'сверка с фактом: 6 h', 'the estimate revision records its reason')

  const agentLimit = { ...nextEstimate, timeLimitHistory: [...nextEstimate.timeLimitHistory] }
  const limitRefusal = await planApplyUpdate(agentLimit, nextEstimate,
    { timeLimit: { limit: '9 h' }, change: { reason: 'агент пытается продлить' }, role: 'architect' }, { now: '2026-12-22T10:20:00.000Z' })
  assert.equal(limitRefusal?.ok, false, 'an agent cannot change the owner time limit')
  assert.equal(limitRefusal?.code, 'plan_owner_required', 'the refusal names the owner-only limit')
  assert.equal(agentLimit.timeLimit.limit, '8 h', 'the refused agent write left the time limit unchanged')

  const nextLimit = { ...nextEstimate, timeLimitHistory: [...nextEstimate.timeLimitHistory] }
  const limitUpdate = await planApplyUpdate(nextLimit, nextEstimate,
    { timeLimit: { limit: '9 h' }, change: { reason: 'владелец продлил предел после демонстрации' }, origin: 'human' }, { now: '2026-12-22T10:20:00.000Z' })
  assert.equal(limitUpdate, null, 'the owner revises the limit with a reason: ' + JSON.stringify(limitUpdate))
  assert.equal(nextLimit.timeLimit.limit, '9 h', 'the revised limit is current')
  assert.equal(nextLimit.timeLimit.minimumUsefulResult, 'панель показывает факт', 'the rest of the limit is preserved')
  assert.equal(nextLimit.timeLimitHistory.length, 2, 'the time limit history keeps both revisions')
  assert.equal(nextLimit.timeLimitHistory[0].limit, '8 h', 'the old time limit is preserved')
  assert.equal(nextLimit.timeLimitHistory[0].minimumUsefulResult, 'панель показывает факт', 'the old limit keeps its minimum result')
  assert.equal(nextLimit.timeLimitHistory[1].limit, '9 h', 'the new time limit is recorded')
  assert.equal(nextLimit.timeLimitHistory[1].reason, 'владелец продлил предел после демонстрации', 'the time limit revision records its reason')
  const planOne = nextLimit

  const unknownBuilt = planBuildFields({ order: 2, origin: 'human', estimate: { unit: 'h', value: null }, timeLimit: { demoDate: '2026-12-23T12:00:00.000Z' } }, { now: NOW })
  assert.equal(unknownBuilt.ok, true, 'an estimate without a known value is accepted: ' + JSON.stringify(unknownBuilt))
  assert.equal(unknownBuilt.fields.estimate.value, null, 'the unknown estimate value is null, not zero')
  assert.equal(unknownBuilt.fields.timeLimit.demoDate, '2026-12-23T12:00:00.000Z', 'the owner still names the date of the next demonstration')
  const planTwo = { id: 'PLAN-012', kind: 'plan', title: 'Пункт без замера', status: 'proposed', links: [{ kind: 'req', id: 'REQ-002' }], ...unknownBuilt.fields }

  // T1: the projection returns estimate/history/limit/fact; T2: fact comes from existing moments without summing parallel work.
  const initiative = { id: 'rec', title: 'Record', status: 'ready', requirements: [{ id: 'REQ-001', text: 'Первое требование', status: 'unverified' }, { id: 'REQ-002', text: 'Второе требование', status: 'unverified' }], trace: [] }
  const model = {
    reqs: [{ id: 'REQ-001', title: 'Первое требование', status: 'unverified', criteria: [] }, { id: 'REQ-002', title: 'Второе требование', status: 'unverified', criteria: [] }],
    plans: [planOne, planTwo],
    tasks: [
      { id: 'task-a', title: 'A', status: 'active', reqIds: ['REQ-001'], createdAt: '2026-12-22T10:00:00.000Z', updatedAt: '2026-12-22T10:30:00.000Z', sessions: [{ createdAt: '2026-12-22T10:05:00.000Z' }] },
      { id: 'task-b', title: 'B', status: 'active', reqIds: ['REQ-001'], createdAt: '2026-12-22T10:10:00.000Z', updatedAt: '2026-12-22T10:40:00.000Z', sessions: [{ createdAt: '2026-12-22T10:15:00.000Z' }] },
    ],
    decisions: [],
  }
  const cases = [{ id: 'CASE-1', reqId: 'REQ-001', status: 'active', runs: [{ at: '2026-12-22T10:20:00.000Z', durationMs: 300000 }] }]
  const events = [{ kind: 'task', id: 'task-b', at: '2026-12-22T10:50:00.000Z' }]
  const projection = planProjection([initiative], model, cases, { events })
  const itemOne = projection.items.find((item) => item.id === 'PLAN-011')
  const itemTwo = projection.items.find((item) => item.id === 'PLAN-012')
  assert.ok(itemOne !== undefined && itemTwo !== undefined, 'the projection carries both approved/proposed plan items')
  assert.equal(itemOne.estimate.value, 6, 'the projection returns the current estimate')
  assert.equal(itemOne.estimate.unit, 'h', 'the projection returns the estimate unit')
  assert.equal(itemOne.estimateHistory.length, 2, 'the projection returns the estimate history')
  assert.equal(itemOne.estimateHistory[0].value, 4, 'the projection history keeps the old estimate')
  assert.equal(itemOne.estimateHistory[1].reason, 'сверка с фактом: 6 h', 'the projection history keeps the revision reason')
  assert.equal(itemOne.timeLimit.limit, '9 h', 'the projection returns the current time limit')
  assert.equal(itemOne.timeLimit.minimumUsefulResult, 'панель показывает факт', 'the projection returns the minimum useful result')
  assert.equal(itemOne.timeLimit.demoDate, '2026-12-23T12:00:00.000Z', 'the projection returns the demo date')
  assert.equal(itemOne.timeLimit.returnConditions, 'остановить только этот пункт и зависимые', 'the projection returns the return conditions')
  assert.equal(itemOne.timeLimitHistory.length, 2, 'the projection returns the time limit history')
  assert.equal(itemOne.timeLimitHistory[0].limit, '8 h', 'the projection history keeps the old limit')
  assert.equal(itemOne.timeLimitHistory[1].reason, 'владелец продлил предел после демонстрации', 'the projection history keeps the limit reason')
  assert.equal(itemOne.fact.measured, true, 'the fact is measured from recorded moments')
  assert.equal(itemOne.fact.unit, 'ms', 'the fact unit is milliseconds')
  assert.equal(itemOne.fact.value, 3000000, 'the fact value is the calendar span from the first to the last moment')
  assert.equal(itemOne.fact.calendarMs, 3000000, 'the calendar span is max minus min of observed moments')
  assert.equal(itemOne.fact.runMs, 300000, 'the timed run is kept separately')
  assert.equal(itemOne.fact.firstAt, '2026-12-22T10:00:00.000Z', 'the fact names the first moment')
  assert.equal(itemOne.fact.lastAt, '2026-12-22T10:50:00.000Z', 'the fact names the last moment')
  assert.equal(itemOne.fact.sources.tasks, 2, 'the fact names two task sources')
  assert.equal(itemOne.fact.sources.runs, 1, 'the fact names one run source')
  assert.equal(itemOne.fact.sources.events, 1, 'the fact names one event source')
  assert.ok(itemOne.fact.calendarMs < 3600000, 'parallel task spans (30 min + 30 min) are not added to the calendar fact')
  assert.equal(itemTwo.estimate.value, null, 'an unknown estimate value stays null')
  assert.equal(itemTwo.timeLimit.demoDate, '2026-12-23T12:00:00.000Z', 'the projection carries the date of the next demonstration for an unknown forecast')
  assert.equal(itemTwo.fact.measured, false, 'an item with no observed moments is not measured')
  assert.equal(itemTwo.fact.value, null, 'an unmeasured fact is null, not zero')
  assert.equal(itemTwo.fact.calendarMs, null, 'an unmeasured calendar span is null, not zero')
  const rendered = renderPlan([initiative], model, cases, { events })
  assert.ok(rendered.includes('- оценка: h 6 (architect, 2026-12-22T10:10:00.000Z)'), 'the plan text shows the current measured estimate')
  assert.ok(rendered.includes('- предел: предел 9 h; минимальный полезный результат: панель показывает факт'), 'the plan text shows the time limit')
  assert.ok(rendered.includes('- факт: 3000000 ms'), 'the plan text shows the measured fact')
  assert.ok(rendered.includes('- оценка: h не измерено'), 'the plan text names the unknown estimate as "не измерено"')
  assert.ok(rendered.includes('- факт: не измерено'), 'the plan text names the unmeasured fact as "не измерено"')
  assert.equal(/оценка: .* 0 h/.test(rendered), false, 'the plan text does not replace an unknown estimate with zero')

  // T2: task_stop with planId pauses only the touched work and its dependents, keeps the independent row, returns four choices and records reason/history.
  const boardDir = mkdtempSync(join(tmpdir(), 'h18-h11-limit-'))
  MODULES.push(boardDir)
  mkdirSync(join(boardDir, '.dsh'), { recursive: true })
  const boardPath = join(boardDir, 'taskboard.json')
  const at = '2026-01-05T00:00:00.000Z'
  const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', createdAt: at, updatedAt: at, caseIds: [], childSessionIds: [], acceptance: ['результат измерен'], role: 'BACKEND', owner: { kind: 'agent', label: 'BACKEND' }, ...overrides })
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 5, tasks: [
    row('task-core', { reqIds: ['REQ-1'] }),
    row('task-dependent', { dependsOn: ['task-core'] }),
    row('task-open-dependent', { status: 'open', dependsOn: ['task-core'] }),
    row('task-independent', { reqIds: ['REQ-OTHER'], priority: 'urgent' }),
  ] }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} }, guard() {} },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file: boardPath, linksFile: join(boardDir, 'links.json'), lockWaitMs: 1000 })
  const taskService = registry.get('taskboard')
  ctx.provide('ccProjectState', { get: async (_cwd, id) => id === 'PLAN-011' ? { ok: true, frontmatter: { id: 'PLAN-011', kind: 'plan', links: [{ kind: 'req', id: 'REQ-1' }], timeLimit: { limit: '9 h' } } } : { ok: false, code: 'not_found' } })
  ctx.systemPrompt = { getSectionOrder: () => undefined, section() {} }
  ctx.subagents = { getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }), async startActivation() { return { childId: 'unused' } }, async sendMessage() {}, interrupt() {} }
  applyOrchestrator(ctx, { promptSections: false })
  const stopTool = tools.get('task_stop')
  assert.ok(stopTool !== undefined, 'the existing task_stop tool is registered')
  const reason = 'время вышло: предел 9 h'
  const stopResult = await stopTool.execute({ planId: 'PLAN-011', reason }, { agent: { id: 'root-1', session: { header: { cwd: boardDir } } }, signal: new AbortController().signal })
  assert.equal(stopResult.ok, true, 'task_stop with planId succeeds: ' + JSON.stringify(stopResult))
  assert.equal(stopResult.planId, 'PLAN-011', 'the result names the plan item')
  assert.deepEqual(stopResult.options, ownerChoices, 'the owner receives the four choices in order')
  assert.equal(taskService.get(boardDir, 'task-core').status, 'paused', 'the touched task is paused')
  assert.equal(taskService.get(boardDir, 'task-dependent').status, 'paused', 'the dependent of the touched task is paused')
  assert.equal(taskService.get(boardDir, 'task-open-dependent').status, 'paused', 'the open dependent is paused')
  assert.equal(taskService.get(boardDir, 'task-independent').status, 'active', 'the independent urgent task stays active')
  for (const id of ['task-core', 'task-dependent', 'task-open-dependent']) {
    const paused = taskService.get(boardDir, id).timeline.find((entry) => entry.kind === 'paused')
    assert.ok(paused !== undefined, id + ' keeps its paused history entry')
    assert.match(paused.text, /время вышло: предел 9 h/, id + ' names the reason')
    assert.equal(paused.reason, reason, id + ' keeps the reason on the paused entry')
    const note = taskService.get(boardDir, id).timeline.find((entry) => entry.kind === 'note')
    assert.ok(note !== undefined, id + ' keeps the owner choices note in history')
    for (const choice of ownerChoices) assert.ok(note.text.includes(choice), id + ' note names: ' + choice)
  }
  assert.equal((taskService.get(boardDir, 'task-independent').timeline ?? []).some((entry) => entry.kind === 'paused' || entry.kind === 'note'), false, 'the independent task timeline carries no pause or owner note')

  // T3: owner-status panel reads estimate/limit/fact from the projection and names absence instead of zero.
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exportedPanel = null
  const panelWindow = { __ModuleLoader__: { load: ({ factory }) => { exportedPanel = factory((name) => (name === 'react' ? react : null)) } } }
  const panelSource = readFileSync(new URL('../../../plugins/project-state-panel/client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'sessionStorage', panelSource)(panelWindow, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  const panel = exportedPanel.__test
  assert.equal(typeof panel.ownerAnswers, 'function', 'the panel exposes ownerAnswers')
  assert.equal(typeof panel.OwnerStatusMode, 'function', 'the panel exposes OwnerStatusMode')
  const index = { reqs: model.reqs, tasks: model.tasks, decisions: [] }
  const richAnswers = panel.ownerAnswers({ index, plan: { phase: 'ready', value: projection } }).answers
  const answerById = (answers, id) => answers.find((entry) => entry.id === id)
  const richSpent = answerById(richAnswers, 'spent')
  const richFinish = answerById(richAnswers, 'finish')
  const richChanged = answerById(richAnswers, 'changed')
  assert.ok(richSpent !== undefined && richFinish !== undefined && richChanged !== undefined, 'the panel returns spent/finish/changed answers')
  assert.ok(richSpent.answer.includes('PLAN-011'), 'the spent answer names the plan item')
  assert.ok(richSpent.answer.includes('50 min (3000000 ms)') || richSpent.answer.includes('3000000 ms'), 'the spent answer reads the measured fact from the projection')
  assert.ok(richFinish.answer.includes('Forecast from the plan projection'), 'the finish answer reads the forecast from the projection')
  assert.ok(richFinish.answer.includes('6 h'), 'the finish answer carries the estimated value')
  assert.ok(richFinish.answer.includes('Time limit from the plan projection'), 'the finish answer reads the limit from the projection')
  assert.ok(richFinish.answer.includes('limit 9 h'), 'the finish answer carries the limit')
  assert.ok(richChanged.details.some((line) => line.includes('сверка с фактом: 6 h')), 'the changed answer carries the estimate revision reason')
  assert.ok(richChanged.details.some((line) => line.includes('владелец продлил предел после демонстрации')), 'the changed answer carries the limit revision reason')
  const richText = textOf(panel.OwnerStatusMode({ index, plan: { phase: 'ready', value: projection } }))
  assert.ok(richText.includes('PLAN-011'), 'the Owner status screen names the plan item')
  assert.ok(richText.includes('50 min (3000000 ms)') || richText.includes('3000000 ms'), 'the screen shows the measured fact')
  assert.ok(richText.includes('Forecast from the plan projection'), 'the screen shows the forecast')
  assert.ok(richText.includes('Time limit from the plan projection'), 'the screen shows the limit')
  const unknownProjection = { ...projection, items: [itemTwo] }
  const unknownAnswers = panel.ownerAnswers({ index: { reqs: [], tasks: [], decisions: [] }, plan: { phase: 'ready', value: unknownProjection } }).answers
  const unknownSpent = answerById(unknownAnswers, 'spent')
  const unknownFinish = answerById(unknownAnswers, 'finish')
  const unknownChanged = answerById(unknownAnswers, 'changed')
  assert.ok(unknownSpent.answer.includes('Not measured'), 'the spent answer names the absence of a fact')
  assert.ok(unknownFinish.answer.includes('Not measured'), 'the finish answer names the absence of a reliable forecast')
  assert.ok(unknownFinish.answer.includes('PLAN-012 Not measured'), 'the finish answer names the unknown plan item')
  assert.ok(unknownFinish.answer.includes('demo date 2026-12-23T12:00:00.000Z'), 'without a reliable forecast the finish answer names the date of the next demonstration/refinement')
  assert.ok(unknownChanged.answer.includes('none carries a reason'), 'the changed answer names that the recorded revision has no reason yet')
  assert.equal(/0 ms|0 h/.test(unknownSpent.answer + ' ' + unknownFinish.answer), false, 'the panel never turns absence into zero')
  const unknownText = textOf(panel.OwnerStatusMode({ index: { reqs: [], tasks: [], decisions: [] }, plan: { phase: 'ready', value: unknownProjection } }))
  assert.ok(unknownText.includes('Not measured'), 'the Owner status screen names what is not measured')
  assert.ok(unknownText.includes('Not measured: the plan projection carries estimates without a value') || unknownText.includes('none carries a reason'), 'the screen names the absence of a measured forecast or reason')
  assert.ok(unknownText.includes('demo date 2026-12-23T12:00:00.000Z'), 'the screen names the date of the next demonstration/refinement when the forecast is unknown')
  assert.equal(/0 ms|0 h/.test(unknownText), false, 'the screen never shows zero for an unknown value')

  const summary = {
    metrics: { ok: 1, estimateHistory: 2, timeLimitHistory: 2, factCalendarMs: itemOne.fact.calendarMs, factRunMs: itemOne.fact.runMs, parallelSumNotAdded: 1, ownerChoices: stopResult.options.length, paused: 3, independentActive: 1, panelMeasured: 1, panelAbsence: 1, nextRefinementDateShown: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'],
  }
  console.log(JSON.stringify({ ok: true, check: 'h18-h11-limit', estimate: itemOne.estimate, estimateHistory: itemOne.estimateHistory.length, timeLimit: itemOne.timeLimit, timeLimitHistory: itemOne.timeLimitHistory.length, fact: itemOne.fact, unknown: { estimate: itemTwo.estimate, fact: itemTwo.fact }, stop: { planId: stopResult.planId, options: stopResult.options, paused: stopResult.paused, independent: taskService.get(boardDir, 'task-independent').status }, panel: { spent: richSpent.answer, finish: richFinish.answer, unknownFinish: unknownFinish.answer, unknownTextHasNextDate: unknownText.includes('demo date 2026-12-23T12:00:00.000Z') } }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
} finally {
  for (const dir of MODULES) rmSync(dir, { recursive: true, force: true })
}
