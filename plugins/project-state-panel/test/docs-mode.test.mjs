/*
PROOF: the Documents mode lists path and date, says not measured, and opens read-only or names a refusal
Behavior: DocsMode draws the registry rows and a read-only document view; a failed read names its refusal; Fails when: a missing registry reads as empty, a row loses path/date, or the view becomes editable.
Production path: plugins/project-state-panel/client.js - DocsMode, DocsDocument, docsSize, DOCS_PATH.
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
function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props?.children)
}

test('an unavailable registry reads as not measured', () => {
  const text = textOf(api.DocsMode({ docs: { phase: 'unavailable', code: 'docs_unreadable', message: 'state/views/docs.json not found' } }))
  assert.match(text, /Not measured/)
  assert.match(text, /docs\.json not found/)
  assert.doesNotMatch(text, /Live documents/)
})

test('a ready registry lists path, review date and size', () => {
  const text = textOf(api.DocsMode({ docs: { phase: 'ready', generatedAt: '2026-12-06T17:00:00.000Z', problems: [], rows: [
    { path: 'docs/INDEX.md', reviewed: '2026-12-06', nextReview: '2027-03-04', size: 2048, stale: null },
    { path: 'docs/GUIDE.md', reviewed: '2026-12-06', nextReview: '2027-03-04', size: 512, stale: null },
  ] } }))
  assert.match(text, /docs\/INDEX\.md/)
  assert.match(text, /Reviewed 6 Dec 2026/)
  assert.match(text, /2\.0 KB/)
  assert.match(text, /512 B/)
})

test('Esc closes the open document and a refused read names its reason', () => {
  let closed = 0
  const tree = api.DocsDocument({ row: { path: 'docs/MISSING.md', content: null, readError: { code: 'not_found', message: 'no entry at docs/MISSING.md' } }, onClose: () => { closed += 1 } })
  tree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.equal(closed, 1)
  const text = textOf(tree)
  assert.match(text, /Document not opened:/)
  assert.match(text, /no entry at docs\/MISSING\.md/)
})

test('opening a document is read-only and a refused read names its reason', () => {
  const tree = api.DocsDocument({ row: { path: 'docs/INDEX.md', content: '# Index', readError: null }, onClose() {} })
  const drawn = JSON.stringify(tree)
  assert.match(drawn, /"className":"ps-docpre"/, 'the read-only content block is missing')
  assert.doesNotMatch(drawn, /contentEditable/, 'the document view must stay read-only')
  const refused = textOf(api.DocsDocument({ row: { path: 'docs/MISSING.md', content: null, readError: { code: 'not_found', message: 'no entry at docs/MISSING.md' } }, onClose() {} }))
  assert.match(refused, /Document not opened:/, 'a failed read must name its refusal')
})
