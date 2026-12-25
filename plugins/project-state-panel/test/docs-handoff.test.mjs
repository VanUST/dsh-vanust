/*
PROOF: document handoff uses the core /docs clipboard and overview, copies only returned text and isolates Overview
Behavior: the panel calls the core /docs clipboard with the chosen scope and sends only the returned text to
  navigator.clipboard.writeText; the manual fallback shows the text on refusal; /docs overview is
  drawn in an iframe with sandbox="" and srcDoc, falling back to text when html is null; the panel
  host registers docs-register, not docs, and only handles register; register goes to /docs-register
  and clipboard/overview stay on the state core /docs; the map editor is optional.
Fails when: clipboard gets text other than the service payload, a refusal is reported as success,
  the iframe allows scripts or same-origin, an empty selection copies all, the panel registers
  /docs itself, or Overview depends on the map editor being present.
Production path: plugins/project-state-panel/client.js - DocsMode; src/store/docs-command.mjs;
  src/docs-command-host.mjs; src/core.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { registerDocsCommand } from '../src/docs-command-host.mjs'
globalThis.require = (name) => (name === 'react' ? {
  createElement: () => null, Fragment: Symbol.for('react.fragment'),
  useState: (initial) => [initial, () => {}], useEffect: () => {}, useCallback: (fn) => fn,
  useMemo: (fn) => fn(), useRef: () => ({ current: null }), Component: class {},
} : null)
const { runDocsCommand } = await import('../src/store/docs-command.mjs')

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const source = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
const host = readFileSync(join(ROOT, 'plugins/project-state-panel/src/docs-command-host.mjs'), 'utf8')
const core = readFileSync(join(ROOT, 'plugins/project-state-panel/src/core.mjs'), 'utf8')

test('clipboard uses the service payload and never reports a refused buffer as success', () => {
  assert.match(source, /clipboard\.writeText\(text\)/, 'clipboard does not receive the returned text')
  assert.match(source, /navigator\.clipboard\.writeText/, 'clipboard write is missing')
  assert.match(source, /op: 'clipboard', scope/, 'clipboard command does not pass the scope')
  assert.match(source, /scope === 'selected' && picked\.length === 0/, 'empty selection is not guarded')
  assert.match(source, /phase: 'manual'/, 'manual fallback state is missing')
  assert.match(source, /Скопируйте текст вручную/, 'manual copy instruction is missing')
  assert.match(source, /totalBytes/, 'totalBytes is not shown')
  assert.match(source, /redactedLines/, 'redactedLines is not shown')
  assert.match(source, /skipped/, 'skipped reasons are not shown')
})
test('overview uses a sandboxed srcDoc iframe without scripts or same-origin, with text fallback', () => {
  assert.match(source, /op: 'overview'/, 'overview command is missing')
  assert.match(source, /sandbox: ''/, 'iframe sandbox is not empty')
  assert.match(source, /srcDoc: overviewHtml/, 'iframe is not fed srcDoc')
  assert.doesNotMatch(source, /allow-scripts/, 'iframe allows scripts')
  assert.doesNotMatch(source, /allow-same-origin/, 'iframe allows same-origin')
  assert.match(source, /overview\.payload\?\.text/, 'text fallback is missing')
  assert.match(source, /overview\.payload\?\.missing/, 'missing inputs are not shown')
})
test('the panel host registers docs-register and leaves /docs to the state core', async () => {
  let registration = null
  registerDocsCommand({ commands: { register: (spec) => { registration = spec } } })
  assert.equal(registration.name, 'docs-register', 'the panel does not register its own docs command')
  assert.notEqual(registration.name, 'docs', 'the panel duplicates the state core /docs')
  const invocation = { rawInput: JSON.stringify({ op: 'clipboard', scope: 'selected', selected: ['docs/GUIDE.md'] }), agent: { session: { header: { cwd: ROOT } } } }
  const coreOp = await registration.handler(invocation)
  assert.equal(coreOp.kind, 'error', 'the panel answers a core /docs operation')
  assert.match(coreOp.text, /^docs: unknown_op/, 'the panel does not send clipboard to the core')
  const overview = await registration.handler({ ...invocation, rawInput: JSON.stringify({ op: 'overview' }) })
  assert.match(overview.text, /^docs: unknown_op/, 'the panel does not send overview to the core')
  assert.doesNotMatch(host, /ctx\.ccProjectState/, 'the panel host reaches the state service directly')
})
test('register goes to the panel command and clipboard/overview stay on the state core /docs', async () => {
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => {
    calls.push(text)
    return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, path: 'docs/NEW.md', registry: 'docs/INDEX.md' }) } } }
  } } }
  const registered = await runDocsCommand(remote, 'session-1', { op: 'register', path: 'docs/NEW.md', purpose: 'new doc' })
  assert.equal(registered.ok, true)
  const clipboard = await runDocsCommand(remote, 'session-1', { op: 'clipboard', scope: 'all' })
  assert.equal(clipboard.ok, true)
  const overview = await runDocsCommand(remote, 'session-1', { op: 'overview' })
  assert.equal(overview.ok, true)
  assert.equal(calls.length, 3)
  assert.match(calls[0], /^\/docs-register \{/, 'register does not use the panel command')
  assert.equal(JSON.parse(calls[0].slice('/docs-register '.length)).op, 'register')
  assert.match(calls[1], /^\/docs \{/, 'clipboard does not use the state core /docs')
  assert.match(calls[2], /^\/docs \{/, 'overview does not use the state core /docs')
})
test('the map editor is optional for the panel', () => {
  assert.match(core, /try \{ designmap = require\('@cc\/dsh-designmap'\) \} catch/, 'the designmap require is not guarded')
  assert.match(core, /let designmap = null/, 'designmap default is missing')
})
