/*
PROOF: the panel corner shows the build and the brief queue, and the debt window is gone
Behavior: the panel header draws the build state from index.drift as one non-clickable line
  (buildLineOf: "Build: in sync", "Build: behind (30)", "Build: not measured") and the number of
  tasks waiting for a new brief; the evidence debt has no header counter and no dialog - it is
  the "Only debt" filter on the requirements screen; the State badge keeps its debt number but
  no longer promises or opens a debt list.
Fails when: a debt counter or a DebtList/dialog comes back, the corner loses the build line or
  the brief number, the build line is computed from anything but the drift projection, or the
  badge text points at a list that does not exist.
Production path: plugins/project-state-panel/client.js (ProjectStatePage header and navfoot,
  buildLineOf, PanelTrigger) over state/views/index.json produced by the project-state core.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function loadPanel() {
  const react = {
    createElement: () => null,
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: () => [null, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const api = loadPanel().__test

test('the header carries one build line and only when it has news, and draws no debt counter', () => {
  assert.equal(SOURCE.includes('function DebtList'), false, 'the debt dialog came back')
  assert.equal(SOURCE.includes('DEBT_OPEN_KEY'), false, 'the debt-window opener came back')
  assert.equal(SOURCE.includes('DEBT_OPEN_EVENT'), false, 'the debt-window event came back')
  assert.equal(/ps-count debt/.test(SOURCE), false, 'the corner still draws a DEBT counter')
  // The owner removed the always-on corner (build line, brief queue, projection version) on
  // 2026-12-07: a badge that never changes is decoration. The build line survives as a warning
  // that appears only when the running server differs from what is installed.
  const header = SOURCE.slice(SOURCE.indexOf("h('div', { className: 'ps-top' },") , SOURCE.indexOf("filter === null ? null : h('div', { className: 'ps-filterbar'"))
  assert.match(header, /driftNeedsAttention\(index\?\.drift\)/, 'the header no longer gates the build line on news')
  assert.match(header, /buildLineOf\(index\.drift\)/, 'the header does not draw the build line')
  assert.doesNotMatch(header, /Needs a new brief/, 'the brief queue came back to the header')
  assert.doesNotMatch(header, /index\.schemaVersion/, 'the projection version came back to the header')
  assert.doesNotMatch(header, /counts\.req/, 'REQ still occupies the corner')
  assert.doesNotMatch(header, /counts\.task/, 'TASK still occupies the corner')
  assert.doesNotMatch(header, /counts\.test/, 'TEST still occupies the corner')
})

test('the build line is one sentence from the drift projection', () => {
  assert.equal(api.buildLineOf({ status: 'in-sync', count: 0 }), 'Build: in sync')
  assert.equal(api.buildLineOf({ status: 'behind', count: 30 }), 'Build: behind (30)')
  assert.equal(api.buildLineOf({ status: 'unknown', count: null }), 'Build: not measured')
  assert.equal(api.buildLineOf(null), 'Build: not measured')
  // The left column draws it as a line, not as a mode.
  assert.match(SOURCE, /ps-buildline/, 'the left column has no build line')
  assert.equal(SOURCE.includes("modeButton('drift'"), false, 'drift is still a navigation mode')
  assert.equal(SOURCE.includes('function DriftMode'), false, 'the drift page component came back')
})

test('the debt lives on the requirements filter, and the badge keeps only its number', () => {
  assert.match(SOURCE, /Only debt/, 'the requirements filter lost the debt option')
  const badge = SOURCE.slice(SOURCE.indexOf('function PanelTrigger'), SOURCE.indexOf("apply(ctx)"))
  assert.match(badge, /Evidence debt: \$\{debt\}/, 'the State badge lost its debt number')
  assert.doesNotMatch(badge, /debt list|debt-list|evidence-debt list/, 'the badge still points at a removed debt list')
})
