/*
PROOF: one list rule orders every section oldest/newest with a separate status filter and search
Behavior: selectRows sorts presentation rows by time under the given direction, drops rows with
  no readable time to the end, breaks ties by a stable key, filters by status and search, and
  never changes the input array.
Fails when: unknown dates move to the top, ties lose their stable key, the status or query filter
  is ignored, the direction is reversed, or the module mutates its input.
Production path: plugins/project-state-panel/client.js - selectRows; used by requirements,
  board, tests, documents and plan events.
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
    Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported.__test
}
const api = loadPanel()
const rows = [
  { id: 'B', status: 'open', updatedAt: '2026-12-01T10:00:00Z', title: 'beta' },
  { id: 'A', status: 'done', updatedAt: '2026-12-03T10:00:00Z', title: 'alpha' },
  { id: 'C', status: 'open', updatedAt: 'not a date', title: 'gamma' },
  { id: 'D', status: 'open', updatedAt: '2026-12-03T10:00:00Z', title: 'delta' },
]
test('newest and oldest sort by time, unknown dates last, ties by stable key', () => {
  assert.deepEqual(api.selectRows(rows, { direction: 'new' }, {}).map((row) => row.id), ['A', 'D', 'B', 'C'])
  assert.deepEqual(api.selectRows(rows, { direction: 'old' }, {}).map((row) => row.id), ['B', 'A', 'D', 'C'])
  assert.deepEqual(rows.map((row) => row.id), ['B', 'A', 'C', 'D'], 'the input array is unchanged')
})
test('status filter and search are independent from the order', () => {
  assert.deepEqual(api.selectRows(rows, { direction: 'new', status: 'open' }, {}).map((row) => row.id), ['D', 'B', 'C'])
  assert.deepEqual(api.selectRows(rows, { direction: 'new', query: 'alph' }, {}).map((row) => row.id), ['A'])
})
