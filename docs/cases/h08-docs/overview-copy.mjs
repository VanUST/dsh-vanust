/*
PURPOSE   H08 AC-1: designmap overview builds the four project documents into a static isolated
          HTML page and a readable text fallback; copy-docs copies only allowed documents, reports
          volume/copied/skipped with reasons, redacts secret lines, excludes secret paths,
          docs/analysis and docs/cases and paths outside the workspace, honours an explicit
          selected/allowed list; old designmap pages stay untouched; the copied set alone names
          the rule owner, links and verification method.
INPUTS    A disposable workspace with docs, secret-looking files, old designmap/pages/*.excalidraw,
          and the designmap command handler (overview, copy-docs).
OUTPUTS   exit 0 with ok true when every H08 rule holds, exit 1 at the first failure.
KEYWORDS  H08, designmap, overview, CSP, copy-docs, handoff, redaction, excalidraw
*/
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCommandHandler } from '../../../plugins/designmap/src/command.mjs'
import { docsProjection } from '../../../plugins/project-state/lib/docs-registry.mjs'
import { registerDocsCommand } from '../../../plugins/project-state-panel/src/docs-command-host.mjs'

const ws = mkdtempSync(join(tmpdir(), 'h08-docs-'))
mkdirSync(join(ws, 'docs'), { recursive: true })
mkdirSync(join(ws, 'designmap', 'pages'), { recursive: true })
const doc = (name, text) => writeFileSync(join(ws, 'docs', name), text)
doc('GUIDE.md', '# Руководство\nКак устроен кит <тег> & "кавычки".\n')
doc('ARCHITECTURE.md', '# Архитектура\nГраницы и контракты.\n')
doc('TERMINOLOGY.md', '# Словарь\nОдин термин — одно значение.\n')
const today = new Date().toISOString().slice(0, 10)
const nextReview = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
const registry = (rows) => '# Реестр\n\n| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n' + rows.join('\n') + '\n'
doc('INDEX.md', registry([
  '| docs/GUIDE.md | справочник | orchestrator | руководство | ' + nextReview + ' | ' + today + ' | |',
  '| docs/ARCHITECTURE.md | справочник | architect | архитектура | ' + nextReview + ' | ' + today + ' | docs/GUIDE.md |',
  '| docs/TERMINOLOGY.md | справочник | docs | словарь | ' + nextReview + ' | ' + today + ' | docs/GUIDE.md |',
  '| docs/INDEX.md | реестр | docs | реестр | ' + nextReview + ' | ' + today + ' | docs/GUIDE.md |',
]))
doc('plan.md', '# Правило передачи\nВладелец правила: Оркестратор (доска задач).\nСвязи: R-H17, docs/ARCHITECTURE.md, docs/cases/h08-docs/overview-copy.mjs.\nПроверка: node docs/cases/h08-docs/overview-copy.mjs.\n')
doc('notes.md', '# Заметки\napi_key: secret-value-123\nобычная строка\npassword: hunter2\n')
doc('secret.env', 'API_KEY=hidden\n')
doc('outside.txt', 'Анализ записи\n')
mkdirSync(join(ws, 'docs', 'analysis'), { recursive: true })
mkdirSync(join(ws, 'docs', 'cases'), { recursive: true })
writeFileSync(join(ws, 'docs', 'analysis', 'record.md'), '# Запись анализа\n')
writeFileSync(join(ws, 'docs', 'cases', 'case.md'), '# Кейс\n')
writeFileSync(join(ws, 'README.md'), '# Кит\n')
writeFileSync(join(ws, '.env'), 'TOKEN=hidden\n')
const oldPage = join(ws, 'designmap', 'pages', 'old.excalidraw')
const oldBytes = '{"type":"excalidraw","version":2,"elements":[{"id":"old"}],"appState":{}}\n'
writeFileSync(oldPage, oldBytes)
const handler = createCommandHandler({ hostFor: () => ({ designmapDir: join(ws, 'designmap'), workspace: ws }) })
const call = async (op) => {
  const result = await handler({ rawInput: JSON.stringify(op), agent: {} })
  return result
}

const overview = await call({ op: 'overview' })
assert.equal(overview.kind, 'success', 'overview runs through the designmap command: ' + overview.text)
const ov = JSON.parse(overview.text)
assert.equal(ov.ok, true, 'overview reports ok')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'overview.html')), true, 'overview HTML is written under designmap/out')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'overview.txt')), true, 'overview text fallback is written under designmap/out')
const html = readFileSync(join(ws, 'designmap', 'out', 'overview.html'), 'utf8')
const text = readFileSync(join(ws, 'designmap', 'out', 'overview.txt'), 'utf8')
assert.match(html, /default-src 'none'/, 'the overview CSP forbids every default source')
assert.doesNotMatch(html, /<script/i, 'the overview has no script')
assert.doesNotMatch(html, /localStorage|sessionStorage/i, 'the overview has no web storage')
assert.doesNotMatch(html, /https?:\/\//i, 'the overview has no network address')
assert.doesNotMatch(html, /fetch\(|XMLHttpRequest|sendBeacon/i, 'the overview has no network call')
assert.ok(html.includes('&lt;тег&gt; &amp; &quot;кавычки&quot;'), 'the overview escapes HTML special characters')
assert.equal(html.includes('<тег>'), false, 'raw HTML from a document is never inserted')
assert.equal(ov.sources.length, 4, 'overview reads the four project documents')
for (const name of ['docs/GUIDE.md', 'docs/ARCHITECTURE.md', 'docs/TERMINOLOGY.md', 'docs/INDEX.md']) {
  assert.ok(ov.sources.includes(name), 'overview names the source ' + name)
  assert.ok(text.includes(name), 'the text fallback names ' + name)
}
assert.ok(text.includes('Как устроен кит <тег> & "кавычки".'), 'the text fallback keeps the readable text verbatim')
assert.equal(ov.text, text, 'the returned text equals the written fallback')
assert.equal(readFileSync(oldPage, 'utf8'), oldBytes, 'overview does not touch the old excalidraw page')

const selected = ['docs/plan.md', 'docs/notes.md', 'docs/secret.env', 'docs/analysis/record.md', 'docs/cases/case.md', 'docs/missing.md', '../outside.md', '.env']
const copiedResult = await call({ op: 'copy-docs', selected })
assert.equal(copiedResult.kind, 'success', 'copy-docs runs through the designmap command: ' + copiedResult.text)
const cp = JSON.parse(copiedResult.text)
assert.equal(cp.ok, true, 'copy-docs reports ok')
assert.equal(cp.destination, 'designmap/out/handoff', 'the default handoff destination is designmap/out/handoff')
const copiedPaths = cp.copied.map((entry) => entry.path).sort()
assert.deepEqual(copiedPaths, ['docs/notes.md', 'docs/plan.md'], 'only the allowed ordinary documents are copied')
assert.ok(cp.copied.every((entry) => entry.bytes > 0 && /^[0-9a-f]{64}$/.test(entry.sha256)), 'each copied file reports volume and hash')
assert.equal(cp.totalBytes, cp.copied.reduce((sum, entry) => sum + entry.bytes, 0), 'the total volume equals the sum of copied files')
const skippedBy = new Map(cp.skipped.map((entry) => [entry.path, entry.reason]))
assert.equal(skippedBy.get('docs/analysis/record.md'), 'record_not_document', 'docs/analysis is excluded with a reason')
assert.equal(skippedBy.get('docs/cases/case.md'), 'record_not_document', 'docs/cases is excluded with a reason')
assert.equal(skippedBy.get('docs/secret.env'), 'secret_path', 'a secret path is excluded with a reason')
assert.equal(skippedBy.get('docs/missing.md'), 'missing', 'a missing file is skipped with a reason')
assert.equal(skippedBy.get('../outside.md'), 'outside_workspace', 'a path outside the workspace is refused')
assert.equal(skippedBy.get('.env'), 'secret_path', 'a secret root path is excluded with a reason')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'secret.env')), false, 'the secret path is not written to the handoff')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'analysis', 'record.md')), false, 'docs/analysis is not written to the handoff')
const notes = readFileSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'notes.md'), 'utf8')
assert.equal(notes.includes('secret-value-123'), false, 'the secret line value is masked')
assert.equal(notes.includes('hunter2'), false, 'the password line value is masked')
assert.equal((notes.match(/\[строка скрыта: возможный секрет\]/g) ?? []).length, 2, 'the masked lines carry the redaction marker')
assert.ok(notes.includes('обычная строка'), 'the ordinary line survives the handoff')
const planCopied = readFileSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'plan.md'), 'utf8')
assert.ok(planCopied.includes('Владелец правила: Оркестратор'), 'the copied set names the rule owner')
assert.ok(planCopied.includes('Связи: R-H17'), 'the copied set names the links')
assert.ok(planCopied.includes('Проверка: node docs/cases/h08-docs/overview-copy.mjs'), 'the copied set names the verification method')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'handoff', 'designmap')), false, 'old designmap pages are not copied into the handoff')
assert.equal(readFileSync(oldPage, 'utf8'), oldBytes, 'copy-docs leaves the old excalidraw page untouched')

const explicit = await call({ op: 'copy-docs', selected: ['README.md', 'docs/plan.md'], allowed: ['docs', 'README.md'], destination: 'designmap/out/explicit' })
const ex = JSON.parse(explicit.text)
assert.equal(ex.ok, true, 'copy-docs honours an explicit selected/allowed list')
assert.deepEqual(ex.copied.map((entry) => entry.path).sort(), ['README.md', 'docs/plan.md'], 'the explicit allowed list copies the named documents')
const denied = await call({ op: 'copy-docs', destination: 'designmap/out/denied' })
const dn = JSON.parse(denied.text)
assert.equal(dn.copied.some((entry) => entry.path === 'README.md'), false, 'the default allowed list does not walk outside docs/')
assert.ok(dn.copied.every((entry) => entry.path.startsWith('docs/')), 'the default allowed copy stays inside docs/')
const escape = await call({ op: 'copy-docs', destination: '../handoff-escape' })
assert.equal(escape.kind, 'error', 'a destination outside the workspace is refused')
assert.match(escape.text, /outside_workspace|leaves the workspace/, 'the refusal names the escape from the workspace')

// R-H17 AC-2: a stale description is marked stale, not presented as current architecture.
const staleWs = mkdtempSync(join(tmpdir(), 'h08-stale-'))
mkdirSync(join(staleWs, 'docs'), { recursive: true })
writeFileSync(join(staleWs, 'docs', 'GUIDE.md'), '# Guide\n')
writeFileSync(join(staleWs, 'docs', 'ARCHITECTURE.md'), '# Architecture\n')
writeFileSync(join(staleWs, 'docs', 'INDEX.md'), registry([
  '| docs/ARCHITECTURE.md | справочник | architect | архитектура | 2999-01-01 | 2020-01-01 | docs/GUIDE.md |',
]))
const staleProjection = docsProjection(staleWs, new Date().toISOString(), new Date('2026-12-22T12:00:00.000Z'))
assert.equal(staleProjection.complete, true, 'the stale registry is structurally valid')
assert.ok(staleProjection.stale.some((entry) => entry.path === 'docs/ARCHITECTURE.md' && entry.reason === 'document_stale'), 'a changed dependency marks the description stale: ' + JSON.stringify(staleProjection.stale))

// R-H17 AC-3 / R-H18 AC-3: the owner interface routes register and copy through the panel command host.
let registeredHandler = null
registerDocsCommand({ commands: { register: (entry) => { registeredHandler = entry.handler } } })
assert.equal(typeof registeredHandler, 'function', 'the panel registers the docs-register command')
const humanRegister = await registeredHandler({ rawInput: JSON.stringify({ op: 'register', path: 'docs/plan.md', type: 'справочник', owner: 'orchestrator', purpose: 'handoff rule', reviewed: today, nextReview, links: 'docs/GUIDE.md' }), origin: 'human', agent: { session: { header: { cwd: ws } } } })
assert.equal(humanRegister.kind, 'success', 'a human-origin registration succeeds through the owner interface: ' + humanRegister.text)
assert.match(readFileSync(join(ws, 'docs', 'INDEX.md'), 'utf8'), /\| docs\/plan\.md \| справочник \| orchestrator \| handoff rule \|/, 'registration writes path, owner, purpose and dates')
const duplicateRegister = await registeredHandler({ rawInput: JSON.stringify({ op: 'register', path: 'docs/plan.md', type: 'справочник', owner: 'orchestrator', purpose: 'handoff rule', reviewed: today, nextReview, links: 'docs/GUIDE.md' }), origin: 'human', agent: { session: { header: { cwd: ws } } } })
assert.match(duplicateRegister.text, /^docs: document_exists/, 'a duplicate registration is refused')
const agentRegister = await registeredHandler({ rawInput: JSON.stringify({ op: 'register', path: 'docs/notes.md', type: 'справочник', owner: 'orchestrator', purpose: 'agent try', reviewed: today, nextReview, links: '' }), origin: 'agent', agent: { session: { header: { cwd: ws } } } })
assert.match(agentRegister.text, /^docs: human_origin_required/, 'an agent-origin registration is refused')
globalThis.require = (name) => (name === 'react' ? { createElement: () => null, Fragment: Symbol.for('react.fragment'), useState: (i) => [i, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }), Component: class {} } : null)
const { runDocsCommand } = await import('../../../plugins/project-state-panel/src/store/docs-command.mjs')
const calls = []
const fakeRemote = { commands: { execute: async (_sessionId, command) => { calls.push(command); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true }) } } } } } }
await runDocsCommand(fakeRemote, 's-1', { op: 'register', path: 'docs/plan.md', type: 'справочник', owner: 'orchestrator', purpose: 'p', reviewed: today, nextReview, links: '' })
await runDocsCommand(fakeRemote, 's-1', { op: 'clipboard', scope: 'all' })
await runDocsCommand(fakeRemote, 's-1', { op: 'overview' })
assert.match(calls[0] ?? '', /^\/docs-register \{/, 'register goes through the panel owner command')
assert.match(calls[1] ?? '', /^\/docs \{/, 'clipboard goes through the state core owner command')
assert.match(calls[2] ?? '', /^\/docs \{/, 'overview goes through the state core owner command')

// R-H18 AC-1: the registration form substitutes path, dates and owner, all editable.
const panelSource = readFileSync(new URL('../../../plugins/project-state-panel/client.js', import.meta.url), 'utf8')
const react = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'), useState: (i) => [typeof i === 'function' ? i() : i, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }) }
let exported = null
new Function('window', 'document', 'sessionStorage', panelSource)({ __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
const api = exported.__test
const tree = api.DocumentRegister({ remote: {}, sessionId: 's' })
const allOfType = (node, type, out = []) => { if (node === null || node === undefined || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) allOfType(child, type, out); return out } if (node.type === type) out.push(node); allOfType(node.props?.children, type, out); return out }
const inputs = allOfType(tree, 'input')
assert.ok(inputs.some((input) => input.props.value === 'orchestrator'), 'the owner is prefilled')
assert.ok(inputs.some((input) => input.props.placeholder === 'docs/NEW.md'), 'the manual path fallback is present')
const dates = inputs.filter((input) => input.props.type === 'date').map((input) => input.props.value)
assert.equal(dates.length, 2, 'the review dates are prefilled')
assert.ok(dates.every((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)), 'the prefilled dates have a checkable shape')

if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('CASE_NEGATIVE_CONTROL: the driver must break its own assertion')
console.log(JSON.stringify({ ok: true, check: 'h08-docs', workspace: ws, sources: ov.sources.length, copied: copiedPaths, skipped: cp.skipped.length, redacted: notes.includes('[строка скрыта: возможный секрет]'), oldPageUnchanged: readFileSync(oldPage, 'utf8') === oldBytes, explicit: ex.copied.map((entry) => entry.path).sort(), stale: staleProjection.stale.map((entry) => entry.path + ':' + entry.reason), interfaceCalls: calls.map((entry) => entry.split(' ')[0]), prefilledOwner: 'orchestrator' }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
