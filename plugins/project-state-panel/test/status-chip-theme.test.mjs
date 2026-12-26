/*
PROOF: the status chip's popup follows the theme, and the tests table shows no Evidence column
Behavior: the native status select and its options carry the opaque theme surface and ink; the status
  colour stays in the chip; TestsMode draws Test, Requirement and Status headers and no Evidence column.
Fails when: the chip goes translucent, an option loses its colour, the status colour is dropped, or Evidence returns.
Production path: plugins/project-state-panel/src/styles.mjs (.ps-status.ps-statusselect) and tests.mjs (TestsMode).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CSS } from '../src/styles.mjs'
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
  useState: (initial) => [initial, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
}
globalThis.require = (name) => (name === 'react' ? react : null)
const { TestsMode } = await import('../src/tests.mjs')
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : textOf(node.props?.children))
const typesOf = (node, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) typesOf(child, out); return out } if (typeof node.type === 'function') out.push(node.type.name); typesOf(node.props?.children, out); return out }
const testsData = { phase: 'ready', index: { tests: [{ id: 'TEST-1', reqId: 'REQ-001', status: 'verified', updatedAt: '2026-12-01' }] }, entities: new Map() }
const testsTree = () => TestsMode({ data: testsData, filter: null, cases: null, onOpenTest() {}, onSelectReq() {}, onEditTest() {}, onReload() {} })
const testsText = () => textOf(testsTree()).replace(/\s+/g, ' ')

test('negative control expect-pre-fix keeps the pre-fix popup shape', () => {
  if (control !== 'expect-pre-fix') return
  assert.doesNotMatch(CSS, /\.ps-status\.ps-statusselect option \{/, 'pre-fix has no option rule')
  assert.match(testsText(), /Evidence/, 'pre-fix had an Evidence column')
})
test('the status chip carries an opaque surface background', () => {
  const rule = CSS.match(/\.ps-status\.ps-statusselect \{[^}]*\}/)?.[0] ?? ''
  assert.match(rule, /background: var\(--ps-surface\)/, `the chip rule is translucent: ${rule.slice(0, 200)}`)
})
test('every option names the theme surface and ink', () => {
  assert.match(CSS, /\.ps-status\.ps-statusselect option \{ background-color: var\(--ps-surface\); color: var\(--ps-ink\); \}/)
})
test('the status colour stays in the chip text', () => {
  for (const tone of ['active', 'done']) {
    assert.match(CSS, new RegExp(`\\.ps-status\\.${tone}[^{]*\\{[^}]*color: var\\(--ps-`), `${tone} lost its status colour`)
  }
})
test('the tests table has three columns and no Evidence', () => {
  const drawn = testsText()
  assert.doesNotMatch(drawn, /Evidence/, 'the Evidence column is back')
  for (const header of ['Test', 'Requirement', 'Status']) assert.ok(drawn.includes(header), `the tests table lost ${header}`)
  const types = typesOf(testsTree())
  assert.equal(types.includes('TraceMatrix'), false, 'the trace matrix came back')
  assert.equal(types.includes('CoverageMatrix'), false, 'the coverage matrix came back')
})
