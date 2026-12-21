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

const ws = mkdtempSync(join(tmpdir(), 'h08-docs-'))
mkdirSync(join(ws, 'docs'), { recursive: true })
mkdirSync(join(ws, 'designmap', 'pages'), { recursive: true })
const doc = (name, text) => writeFileSync(join(ws, 'docs', name), text)
doc('GUIDE.md', '# Руководство\nКак устроен кит <тег> & "кавычки".\n')
doc('ARCHITECTURE.md', '# Архитектура\nГраницы и контракты.\n')
doc('TERMINOLOGY.md', '# Словарь\nОдин термин — одно значение.\n')
doc('INDEX.md', '# Реестр\nДокумент и владелец.\n')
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
assert.equal(skippedBy.get('.env'), 'outside_allowed', 'a path outside the allowed prefixes is skipped with a reason')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'secret.env')), false, 'the secret path is not written to the handoff')
assert.equal(existsSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'analysis', 'record.md')), false, 'docs/analysis is not written to the handoff')
const notes = readFileSync(join(ws, 'designmap', 'out', 'handoff', 'docs', 'notes.md'), 'utf8')
assert.equal(notes.includes('secret-value-123'), false, 'the secret line value is masked')
assert.equal(notes.includes('hunter2'), false, 'the password line value is masked')
assert.ok(notes.includes('api_key: [redacted]') && notes.includes('password: [redacted]'), 'the masked lines name the redaction')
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
const denied = await call({ op: 'copy-docs', selected: ['README.md'], destination: 'designmap/out/denied' })
const dn = JSON.parse(denied.text)
assert.equal(dn.copied.length, 0, 'the default allowed list does not copy README.md')
assert.equal(dn.skipped.find((entry) => entry.path === 'README.md')?.reason, 'outside_allowed', 'the default allowed list names the refusal')
const escape = await call({ op: 'copy-docs', destination: '../handoff-escape' })
assert.equal(escape.kind, 'error', 'a destination outside the workspace is refused')
assert.match(escape.text, /outside_workspace/, 'the refusal names outside_workspace')

console.log(JSON.stringify({ ok: true, check: 'h08-docs', workspace: ws, sources: ov.sources.length, copied: copiedPaths, skipped: cp.skipped.length, redacted: notes.includes('[redacted]'), oldPageUnchanged: readFileSync(oldPage, 'utf8') === oldBytes, explicit: ex.copied.map((entry) => entry.path).sort() }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1'] }))
