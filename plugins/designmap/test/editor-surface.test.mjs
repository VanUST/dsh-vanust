/*
PROOF: the design-map page editor is an editor on open and can take the whole screen
Behavior: PageEditor renders one toolbar with no read/edit toggle; a page switch blurs the select and focuses the frame before lintPage; Fit posts a viewport message; Full screen calls requestFullscreen and follows fullscreenchange; Check renders the host lintPage report; frameDocument hides only the editor entry points and keeps the drawing toolbar; CSS declares the full-screen layout with no dead React Flow chrome.
Fails when: a read mode, keyboard-stuck switch, reload-on-Fit, broken full screen/readability report, or a frame that hides the drawing toolbar returns. CASE_NEGATIVE_CONTROL=expect-pre-fix asserts the pre-fix toggle renders, which fails here.
Production path: plugins/designmap/client/page-view.jsx + client.js, frame.js, styles.js.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const owner = (path) => import(pathToFileURL(join(ROOT, path)).href)
const { frameDocument, FOCUS_MESSAGE, PANEL_SOURCE, VIEWPORT_MESSAGE } = await owner('plugins/designmap/client/frame.js')
const { CSS } = await owner('plugins/designmap/client/styles.js')
const { LOOK } = await owner('plugins/designmap/client/page-view-helpers.js')
const BUNDLE = readFileSync(join(ROOT, 'plugins/designmap/client.frame.js'), 'utf8')
const scene = { elements: [{ id: 'r', type: 'rectangle', x: 0, y: 0, width: 100, height: 100 }], appState: {} }
const clean = { score: 100, verdict: 'clean', counts: {}, findings: [] }
const hostOf = (events = [], report = clean) => ({
  pages: async () => ({ ok: true, value: { pages: [] } }), page: async () => ({ ok: true, value: { scene } }),
  lintPage: async () => { events.push('lint'); return { ok: true, value: report } },
})

/** Load the built client bundle through a fake module loader and a minimal React. */
function loadClient() {
  const source = readFileSync(join(ROOT, 'plugins/designmap/client.js'), 'utf8')
  const state = [], refs = [], listeners = new Map()
  let cursor = 0, refCursor = 0, effects = [], exported = null
  const element = (type, props, children) => ({ type, props: { ...(props ?? {}), ...(children === undefined ? {} : { children }) } })
  const runtime = { jsx: (type, props) => element(type, props, props?.children), jsxs: (type, props) => element(type, props, props?.children), Fragment: 'Fragment' }
  const React = {
    createElement: (type, props, ...children) => element(type, props, children.length <= 1 ? children[0] : children), Fragment: 'Fragment',
    useState: (initial) => { const i = cursor++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial; return [state[i], (next) => { state[i] = typeof next === 'function' ? next(state[i]) : next }] },
    useEffect: (fn) => { effects.push(fn) }, useLayoutEffect: () => {},
    useRef: (initial = null) => { const i = refCursor++; if (!(i in refs)) refs[i] = { current: initial }; return refs[i] },
    useCallback: (fn) => fn, useMemo: (fn) => fn(),
  }
  const window = {
    __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? React : name === 'react/jsx-runtime' ? runtime : {})) } },
    addEventListener() {}, removeEventListener() {}, clearTimeout() {}, setTimeout: (fn) => { fn(); return 0 },
  }
  const document = {
    querySelector: () => null, createElement: () => ({ setAttribute() {}, textContent: '', append() {}, remove() {} }),
    head: { append() {} }, addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: (type) => listeners.delete(type),
    fullscreenElement: null, exitFullscreen: async () => {},
  }
  new Function('window', 'document', 'location', 'fetch', source)(window, document, { href: 'http://localhost/' }, async () => ({ ok: false, status: 0 }))
  return {
    render: (host) => { cursor = 0; refCursor = 0; effects = []; return exported.PageEditor({ host }) },
    runEffects: () => { for (const fn of effects) fn(); effects = [] },
    listeners, document,
  }
}

/** Every text node of the rendered tree, joined. */
function textOf(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (node === null || typeof node !== 'object') return ''
  return Array.isArray(node) ? node.map(textOf).join('') : textOf(node.props?.children)
}

function buttonsOf(node, out = []) {
  if (Array.isArray(node)) node.forEach((child) => buttonsOf(child, out))
  else if (node && typeof node === 'object') {
    if (node.type === 'button') out.push({ text: textOf(node).trim(), props: node.props ?? {} })
    buttonsOf(node.props?.children, out)
  }
  return out
}

function find(node, match) {
  if (Array.isArray(node)) { for (const child of node) { const found = find(child, match); if (found) return found } return null }
  if (node === null || typeof node !== 'object') return null
  return match(node) ? node : find(node.props?.children, match)
}

test('negative control expect-pre-fix keeps the read/edit toggle', () => {
  if (control !== 'expect-pre-fix') return
  assert.ok(textOf(loadClient().render(hostOf())).includes('Edit mode'), 'the pre-fix read/edit toggle is gone')
})

test('the editor renders one toolbar and no edit-mode toggle', () => {
  const tree = loadClient().render(hostOf())
  const text = textOf(tree)
  for (const label of ['Design map', 'Page', 'Reload', 'Check', 'Tidy', 'Render', 'Fit', 'Full screen']) assert.ok(text.includes(label), `the toolbar lost "${label}"`)
  assert.equal(/Edit mode/i.test(text), false, 'the read/edit toggle is back')
  assert.deepEqual(buttonsOf(tree).map((entry) => entry.text).filter((label) => label.startsWith('Edit mode')), [])
  assert.equal(tree.props?.['data-expanded'], 'false')
})

test('the page switch hands the keyboard back, Fit moves the viewport, Full screen expands and Check reads lint', async () => {
  const events = [], messages = [], report = { score: 87, verdict: 'warn', counts: { high: 0, medium: 1, low: 0 }, findings: [{ code: 'tiny-text', severity: 'medium', message: 'Text is too small', elements: ['r'] }] }
  const fetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, text: async () => BUNDLE })
  const client = loadClient(), host = hostOf(events, report)
  client.render(host)
  client.runEffects()
  await new Promise((resolve) => setImmediate(resolve))
  globalThis.fetch = fetch
  const tree = client.render(host)
  find(tree, (n) => n.type === 'iframe').props.ref.current = { focus: () => events.push('focus'), contentWindow: { postMessage: (m) => messages.push(m) } }
  find(tree, (n) => n.props?.className === 'dmv-stage').props.ref.current = { clientWidth: 900, clientHeight: 700 }
  find(tree, (n) => n.props?.className === 'dmv').props.ref.current = { requestFullscreen: async () => events.push('fullscreen') }
  find(tree, (n) => n.type === 'select').props.onChange({ currentTarget: { value: 'page-b', blur: () => events.push('blur') } })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(events.slice(0, 3), ['blur', 'focus', 'lint'], 'the select keeps the keyboard or focus/lint order broke')
  assert.deepEqual(messages[0], { source: PANEL_SOURCE, type: FOCUS_MESSAGE }, 'the frame does not get the focus message')
  const fitTree = client.render(host)
  find(fitTree, (n) => n.type === 'button' && textOf(n) === 'Fit').props.onClick()
  const viewport = messages.find((m) => m.type === VIEWPORT_MESSAGE)
  assert.ok(viewport !== undefined && viewport.source === PANEL_SOURCE && viewport.appState.zoom?.value > 0, 'Fit does not post a viewport message')
  await find(fitTree, (n) => n.type === 'button' && textOf(n) === 'Full screen').props.onClick()
  assert.ok(events.includes('fullscreen'), 'the editor cannot request the whole screen')
  client.document.fullscreenElement = find(fitTree, (n) => n.props?.className === 'dmv').props.ref.current
  client.listeners.get('fullscreenchange')()
  const pageTree = client.render(host)
  assert.equal(pageTree.props['data-expanded'], 'true', 'fullscreenchange does not expand the editor')
  events.length = 0
  find(pageTree, (n) => n.type === 'button' && textOf(n) === 'Check').props.onClick()
  await new Promise((resolve) => setImmediate(resolve))
  const lintTree = client.render(host)
  assert.ok(events.includes('lint'), 'Check does not read the host readability report')
  assert.ok(textOf(lintTree).includes('Readability 87/100') && textOf(lintTree).includes('Text is too small'), 'the report or finding is not shown')
  assert.ok(find(lintTree, (n) => n.props?.className === 'dmv-lint') !== null, 'the lint panel is not rendered')
})

test('the frame keeps the drawing toolbar and hides only the editor entry points', () => {
  const html = frameDocument(BUNDLE, LOOK)
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'))
  assert.ok(style.includes('.HintViewer') && style.includes('.dropdown-menu-button') && style.includes('.help-icon'), 'the frame hides no editor entry point')
  assert.equal(style.includes('.App-toolbar') || style.includes('.zoom-button'), false, 'the frame hides the drawing toolbar or zoom')
  assert.equal(frameDocument(BUNDLE, LOOK, { editing: true }), html, 'an editing option rebuilds the frame document')
})

test('the stylesheet declares the full-screen layout and no dead React Flow chrome', () => {
  assert.ok(CSS.includes('.dmv:fullscreen'), 'the full-screen layout is gone')
  assert.equal(CSS.includes('react-flow') || CSS.includes('dmv-node'), false, 'dead React Flow or node chrome is back')
})
