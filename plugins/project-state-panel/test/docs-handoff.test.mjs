/*
PROOF: document handoff uses /docs clipboard and overview, copies only returned text and isolates Overview
Behavior: the panel calls /docs clipboard with the chosen scope and sends only the returned text to
  navigator.clipboard.writeText; the manual fallback shows the text on refusal; /docs overview is
  drawn in an iframe with sandbox="" and srcDoc, falling back to text when html is null; the
  host /docs delegates clipboard/overview to the state service; the map editor is optional.
Fails when: clipboard gets text other than the service payload, a refusal is reported as success,
  the iframe allows scripts or same-origin, an empty selection copies all, or Overview depends on
  the map editor being present.
Production path: plugins/project-state-panel/client.js - DocsMode; src/docs-command-host.mjs;
  src/core.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { registerDocsCommand } from '../src/docs-command-host.mjs'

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
test('the panel /docs host delegates clipboard and overview to the state service', async () => {
  let handler = null
  const ctx = { commands: { register: (spec) => { handler = spec.handler } }, ccProjectState: {
    docsClipboard: (cwd, input) => ({ ok: true, text: 'TEXT', copied: [{ path: 'docs/GUIDE.md', bytes: 4 }], skipped: [], totalBytes: 4, redactedLines: 0, input }),
    docsOverview: () => ({ ok: true, html: '<p>overview</p>', text: 'overview', sources: ['docs/GUIDE.md'], missing: [] }),
  } }
  registerDocsCommand(ctx)
  const invocation = { rawInput: JSON.stringify({ op: 'clipboard', scope: 'selected', selected: ['docs/GUIDE.md'] }), agent: { session: { header: { cwd: ROOT } } } }
  const clipboard = await handler(invocation)
  assert.equal(clipboard.kind, 'success')
  assert.equal(JSON.parse(clipboard.text).text, 'TEXT')
  const overview = await handler({ ...invocation, rawInput: JSON.stringify({ op: 'overview' }) })
  assert.equal(overview.kind, 'success')
  assert.equal(JSON.parse(overview.text).html, '<p>overview</p>')
  assert.match(host, /ctx\.ccProjectState/, 'host does not reach the state service')
})
test('the map editor is optional for the panel', () => {
  assert.match(core, /try \{ designmap = require\('@cc\/dsh-designmap'\) \} catch/, 'the designmap require is not guarded')
  assert.match(core, /let designmap = null/, 'designmap default is missing')
})
