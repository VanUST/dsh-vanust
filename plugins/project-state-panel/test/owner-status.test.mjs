/*
PROOF: the owner's answers read estimate, time limit and fact from the plan projection
Behavior: the nine answers carry the plan item's estimate, estimate history, time limit,
  time-limit history and measured fact; a missing or null value reads Not measured / no forecast
  recorded and is never zero; the plan state wrapper, its draft and decision counts are read from
  plan.value; the Owner status screen renders the answers from that projection.
Fails when: the panel hard-codes a placeholder while the projection carries a value, treats a
  null estimate or fact as zero, reads counts from the wrong plan level, or drops the history
  reasons.
Production path: plugins/project-state-panel/client.js - ownerAnswers, OwnerStatusMode; the
  plan projection is written by plugins/project-state/lib/views-data.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
function loadPanel() {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
const api = loadPanel().__test
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))
const index = { reqs: [{ id: 'REQ-1', title: 'A requirement', status: 'unverified' }], tasks: [{ id: 'TASK-1', title: 'Work', status: 'active' }], decisions: [] }
function planValue(items = []) {
  return {
    schemaVersion: 2, complete: true, counts: { drafts: 2 }, decisions: [{ id: 'DEC-1', title: 'Owner decision' }],
    items,
  }
}
const richItem = {
  id: 'PLAN-011',
  title: 'Forecast and cost limit',
  estimate: { unit: 'h', value: 4, by: 'orchestrator', at: '2026-12-22T10:00:00.000Z' },
  estimateHistory: [
    { unit: 'h', value: 6, by: 'orchestrator', at: '2026-12-22T09:00:00.000Z', reason: 'waiting for the owner' },
    { unit: 'h', value: 4, by: 'orchestrator', at: '2026-12-22T10:00:00.000Z', reason: 'the check is automated' },
  ],
  timeLimit: { limit: '8 h', minimumUsefulResult: 'the panel shows facts', demoDate: '2026-12-23T12:00:00.000Z', returnConditions: 'the limit stops only this item' },
  timeLimitHistory: [{ limit: '6 h', by: 'owner', at: '2026-12-22T09:30:00.000Z', reason: 'owner granted one more day' }],
  fact: { measured: true, unit: 'ms', value: 7200000, calendarMs: 7200000, runMs: 1200000, firstAt: '2026-12-22T08:00:00.000Z', lastAt: '2026-12-22T10:00:00.000Z', sources: { sessions: 1, tasks: 1, runs: 1, events: 1 } },
}
const emptyItem = {
  id: 'PLAN-012', title: 'No measurements',
  estimate: { unit: 'h', value: null, by: 'orchestrator', at: '2026-12-22T10:00:00.000Z' },
  estimateHistory: [], timeLimit: null, timeLimitHistory: [],
  fact: { measured: false, unit: 'ms', value: null, calendarMs: null, runMs: null, firstAt: null, lastAt: null, sources: { sessions: 0, tasks: 0, runs: 0, events: 0 } },
}
const answerOf = (answers, id) => answers.find((entry) => entry.id === id)
test('the owner answers show the projected estimate, time limit, fact and history reasons', () => {
  const result = api.ownerAnswers({ index, plan: { phase: 'ready', value: planValue([richItem, emptyItem]) } })
  const spent = answerOf(result.answers, 'spent')
  const finish = answerOf(result.answers, 'finish')
  const changed = answerOf(result.answers, 'changed')
  assert.match(spent.answer, /PLAN-011/, 'the fact names the plan item')
  assert.match(spent.answer, /2 h \(7200000 ms\)/, 'the measured fact is shown with its readable duration')
  assert.equal(spent.answer.includes('carry no time'), false, 'the spent placeholder survives while the projection has a fact')
  assert.match(finish.answer, /Forecast from the plan projection/, 'the estimate is not read')
  assert.match(finish.answer, /PLAN-011 4 h/, 'the estimated value is missing')
  assert.match(finish.answer, /PLAN-012 Not recorded/, 'a null estimate reads as Not recorded')
  assert.match(finish.answer, /Time limit from the plan projection/, 'the owner time limit is not read')
  assert.match(finish.answer, /PLAN-011 limit 8 h/, 'the time limit value is missing')
  assert.match(finish.answer, /minimum useful result: the panel shows facts/, 'the minimum useful result is missing')
  assert.match(finish.answer, /demo date 2026-12-23T12:00:00\.000Z/, 'the demo date is missing')
  assert.match(finish.answer, /return conditions: the limit stops only this item/, 'the return conditions are missing')
  const changedText = changed.answer + ' ' + changed.details.join(' ')
  assert.match(changedText, /waiting for the owner/, 'the estimate history reason is missing')
  assert.match(changed.answer, /the check is automated/, 'the later estimate reason is missing')
  assert.match(changedText, /owner granted one more day/, 'the time-limit history reason is missing')
  assert.equal(changed.details.length >= 3, true, 'the history details are missing')
})
test('an absent projection value is explicit and never zero', () => {
  const result = api.ownerAnswers({ index, plan: { phase: 'ready', value: planValue([emptyItem]) } })
  const spent = answerOf(result.answers, 'spent')
  const finish = answerOf(result.answers, 'finish')
  const changed = answerOf(result.answers, 'changed')
  assert.match(spent.answer, /Not recorded/, 'a missing fact is not named')
  assert.match(finish.answer, /Not recorded/, 'a null estimate is not named')
  assert.equal(finish.answer.includes('0 h'), false, 'a null estimate was counted as zero')
  assert.match(changed.answer, /Not recorded/, 'missing history is not named')
  const noPlan = api.ownerAnswers({ index, plan: { phase: 'unavailable', code: 'plan_unreadable', message: 'not read' } })
  for (const id of ['spent', 'finish', 'changed']) {
    assert.match(answerOf(noPlan.answers, id).answer, /Not measured/, 'an unavailable plan is not named')
  }
})
test('the plan state wrapper supplies drafts and decisions to the owner answer', () => {
  const result = api.ownerAnswers({ index, plan: { phase: 'ready', value: planValue([richItem]) } })
  const owner = answerOf(result.answers, 'owner')
  assert.match(owner.answer, /drafts 2/, 'drafts are read from plan.value')
  assert.match(owner.answer, /decisions 1/, 'decisions are read from plan.value')
  const raw = api.ownerAnswers({ index, plan: planValue([richItem]) })
  assert.match(answerOf(raw.answers, 'owner').answer, /drafts 2/, 'a raw plan projection is also read')
})
test('the Owner status screen renders the projection answers', () => {
  const tree = api.OwnerStatusMode({ index, plan: { phase: 'ready', value: planValue([richItem]) } })
  const text = textOf(tree)
  for (const value of ['What has been spent', 'PLAN-011', '7200000 ms', 'When will it finish', 'Forecast from the plan projection', 'Why did the date change', 'waiting for the owner']) {
    assert.ok(text.includes(value), 'the screen misses: ' + value)
  }
})
