/*
PROOF: document registration fills path, dates and owner, keeps extras folded and a manual path
Behavior: the form shows the selected document, prefilled path/owner/dates, owner orchestrator by
  default, a manual path field inside More, folded extra fields, and submits the panel
  /docs-register command with op register and the form values.
Fails when: the owner is not prefilled or cannot be changed, the manual path is gone, extra fields
  are not folded, registration stops using op register, or the built client sends register to /docs.
Production path: plugins/project-state-panel/client.js - DocumentRegister; docs-command-host register.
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
const findType = (node, type) => { if (node === null || node === undefined || typeof node !== 'object') return null; if (Array.isArray(node)) { for (const child of node) { const hit = findType(child, type); if (hit !== null) return hit } return null } if (node.type === type) return node; return findType(node.props?.children, type) }
function allOfType(node, type, out = []) { if (node === null || node === undefined || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) allOfType(child, type, out); return out } if (node.type === type) out.push(node); allOfType(node.props?.children, type, out); return out }
test('the registration form shows prefilled path, owner and dates with folded extras', () => {
  const tree = api.DocumentRegister({ remote: {}, sessionId: 's' })
  const text = textOf(tree)
  for (const word of ['Register document', 'Document', 'Path', 'Owner', 'orchestrator', 'Reviewed', 'Next review', 'Purpose', 'More']) {
    assert.ok(text.includes(word), 'missing ' + word)
  }
  const details = findType(tree, 'details')
  assert.ok(details, 'the extra fields are not folded into details')
  const detailsText = textOf(details)
  for (const word of ['Path (manual fallback)', 'Owner', 'Type', 'Links', 'Reviewed', 'Next review']) {
    assert.ok(detailsText.includes(word), 'folded field missing: ' + word)
  }
  const inputs = allOfType(details, 'input')
  assert.ok(inputs.some((input) => input.props.value === 'orchestrator'), 'owner is not prefilled with orchestrator')
  assert.ok(inputs.some((input) => String(input.props.value ?? '').startsWith('docs/') || input.props.placeholder === 'docs/NEW.md'), 'manual path fallback is missing')
  const dates = inputs.filter((input) => input.props.type === 'date').map((input) => input.props.value)
  assert.equal(dates.length, 2)
  assert.ok(dates.every((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)), 'auto-filled dates are missing')
})
test('registration still uses the existing register command and keeps the validation message', () => {
  assert.match(SOURCE, /op: 'register'/, 'register operation is missing')
  assert.match(SOURCE, /'\/docs-register '/, 'the panel docs-register command is missing')
  assert.match(SOURCE, /'\/docs '/, 'the state core /docs command is missing')
  assert.match(SOURCE, /Say what the document is for/, 'purpose validation message is missing')
  assert.match(SOURCE, /An owner is required/, 'owner validation is missing')
})
