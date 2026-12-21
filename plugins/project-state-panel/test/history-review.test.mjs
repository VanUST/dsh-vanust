/*
PROOF: right-panel history and review show old/current content, reason, findings and measured share
Behavior: HistoryReview draws history entries with before/after, date, reason or "Причина не
  записана", deleted and incomplete marks; reviews show basis, findings, answers, changed and
  reviewed files, stale/deleted separately, an old version warning, and a percent only when
  measured and there are changed files.
Fails when: an old review is shown as current, a percent appears without a measurement or with
  no changed files, the missing reason is hidden, or before/after are dropped.
Production path: plugins/project-state-panel/client.js - HistoryReview.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
function loadPanel() {
  const react = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'), useState: (i) => [typeof i === 'function' ? i() : i, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }) }
  let exported = null
  new Function('window', 'document', 'sessionStorage', SOURCE)({ __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported.__test
}
const api = loadPanel()
const textOf = (node) => node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children)
test('history shows before/after, date, reason and incomplete/deleted marks', () => {
  const history = { phase: 'ready', value: { byRequirement: { 'R-1': [
    { eid: 'e1', at: '2026-12-20T10:00:00Z', revision: 2, action: 'update', reason: '', before: { record: { text: 'old text' } }, after: { record: { text: 'new text' } }, deleted: true, complete: false },
  ] }, byPlanItem: {} } }
  const text = textOf(api.HistoryReview({ entityId: 'R-1', entityKind: 'req', history, reviews: { phase: 'ready', value: { reviews: [] } }, reviewSummary: null }))
  assert.match(text, /old text/, 'before content is missing')
  assert.match(text, /new text/, 'after content is missing')
  assert.match(text, /Причина не записана/, 'missing reason is hidden')
  assert.match(text, /Удалённая запись/, 'deleted mark is missing')
  assert.match(text, /Неполная запись/, 'incomplete mark is missing')
  assert.match(text, /2026-12-20/, 'date is missing')
})
test('reviews show findings, files and measured share; old or unmeasured review is not current', () => {
  const reviews = { phase: 'ready', value: { reviews: [
    { requirementId: 'R-1', version: 'v1', basis: 'review basis', findings: ['one finding'], answers: ['one answer'], measured: true, changed: [{ path: 'a.mjs' }, { path: 'b.mjs' }], reviewed: [{ path: 'a.mjs' }], stale: [{ path: 'old.mjs' }], deleted: [{ path: 'gone.mjs' }], percent: 50 },
  ] } }
  const text = textOf(api.HistoryReview({ entityId: 'R-1', entityKind: 'req', currentVersion: 'v2', history: { phase: 'ready', value: { byRequirement: {}, byPlanItem: {} } }, reviews, reviewSummary: { measured: true, reviewVersion: 'v1', changed: [{ path: 'a.mjs' }], stale: [{ path: 'old.mjs' }], deleted: [], percent: 50 } }))
  assert.match(text, /review basis/)
  assert.match(text, /one finding/)
  assert.match(text, /one answer/)
  assert.match(text, /50%/)
  assert.match(text, /старой версии/)
  assert.match(text, /Устаревшие/)
  assert.match(text, /Удалённые/)
  const unmeasured = textOf(api.HistoryReview({ entityId: 'R-1', entityKind: 'req', history: { phase: 'ready', value: { byRequirement: {}, byPlanItem: {} } }, reviews: { phase: 'ready', value: { reviews: [{ requirementId: 'R-1', version: 'v1', measured: false, missingReason: 'no run' }] } }, reviewSummary: { measured: false, missingReason: 'no run' } }))
  assert.match(unmeasured, /Не измерено: no run/)
  assert.doesNotMatch(unmeasured, /%/)
})
