// Acceptance driver: a requirement saved from the panel is really written and is read back from
// a NEW browser context through the panel's public read path; the file on disk carries the same
// three values. This is the PX-AC-1 persistence layer: "one pass, one save" must leave a record
// that another session can read, not only a "saved" line on the page that wrote it.
//
// Oracle: docs/analysis/panel-owner-view.json R-3 (REQ-357), criterion PX-AC-1: "Правка трёх
// полей требования — один проход и одно сохранение." docs/ARCHITECTURE.md CT-REQUIREMENT: the
// Analysis Record owns the requirement and the panel reads docs/analysis/*.json; the panel never
// writes the file directly, it sends one /analysis upsert. Expected outcome: after one save the
// fresh context shows the new text, weight and criteria, and the record file has the same values
// at rev+1. A save that reports success without writing the record must fail here.
//
// STAND: an isolated HTTP instance on its own port, never the live :3080 and never the real
// records. It copies docs/analysis/panel-owner-view.json and state/ into a temporary tree, serves
// the REAL product bundle (plugins/project-state-panel/client.js) and the REAL React/ReactDOM
// bytes, and runs the REAL /analysis command handler and store (plugins/analysis/analysis.mjs ->
// store.upsert) with the temporary tree as the session cwd. The page mounts the real
// ProjectStatePage through its slot. The public read path is the panel's own
// workspaceFiles.list/read over docs/analysis; the file read is a direct JSON read of the copy.
// No product file, projection or owner record is written.
//
// ARTIFACTS: session1-baseline.png, session1-saved.png, session2-after.png under CASE_ARTIFACTS.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const OUT = process.env.CASE_ARTIFACTS !== undefined && process.env.CASE_ARTIFACTS !== ''
  ? process.env.CASE_ARTIFACTS
  : join(ROOT, '.tmp', 'pv-cross-session-save')
const PANEL = join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const INITIATIVE = 'panel-owner-view'
const REQUIREMENT = 'R-3'
const MARK = 'кросс-сессии'
const NEW_TEXT = 'Требование R-3, сохранённое в одном проходе и прочитанное из другой сессии: текст, вес и критерии совпадают.'
const NEW_CRITERION = 'Критерий PX-AC-1: правка трёх полей сохраняется одним действием и видна в новой сессии.'
const NEW_TIER = 'normal'
const results = []
const notes = []
const check = (name, passed, detail = '') => {
  results.push({ name, passed: passed === true, detail: String(detail).slice(0, 700) })
  console.log(`${passed === true ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' :: ' + String(detail).slice(0, 400)}`)
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const summarize = (extra = {}) => {
  const failed = results.filter((entry) => entry.passed !== true)
  const summary = {
    metrics: {
      checks: results.length,
      pass: results.length - failed.length,
      fail: failed.length,
      saveCommands: extra.saveCommands ?? 0,
      session2Values: extra.session2Values ?? 0,
      fileValues: extra.fileValues ?? 0,
      pageErrors: extra.pageErrors ?? 0,
    },
    coveredCriterionIds: ['PX-AC-1'],
    notes: notes.join(' | '),
    artifacts: ['session1-baseline.png', 'session1-saved.png', 'session2-after.png'],
    results: results.map(({ name, passed, detail }) => ({ name, pass: passed, detail })),
  }
  console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), results }, null, 2))
  if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
    mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
  }
  return failed.length === 0 ? 0 : 1
}
mkdirSync(OUT, { recursive: true })

// The driver's own self-check: it must die when asked to break its assertion.
if (control !== '') {
  check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
  process.exit(summarize())
}

// ---------- the temporary instance: a copy of one real record and the projections ----------
const TEMP = mkdtempSync(join(tmpdir(), 'pv-cross-session-'))
const RECORD_SRC = join(ROOT, 'docs', 'analysis', `${INITIATIVE}.json`)
const RECORD_COPY = join(TEMP, 'docs', 'analysis', `${INITIATIVE}.json`)
mkdirSync(join(TEMP, 'docs', 'analysis'), { recursive: true })
cpSync(RECORD_SRC, RECORD_COPY)
cpSync(join(ROOT, 'state'), join(TEMP, 'state'), { recursive: true })
const baseline = JSON.parse(readFileSync(RECORD_COPY, 'utf8'))
const baselineRow = baseline.requirements.find((row) => row.id === REQUIREMENT)
notes.push(`fixture: ${INITIATIVE}.json rev ${baseline.rev} and state/ copied to ${TEMP}; real files untouched`)
if (baselineRow === undefined) {
  check('fixture has R-3', false, `${INITIATIVE}.json names no ${REQUIREMENT}`)
  process.exit(summarize())
}

// ---------- the real /analysis command handler and the real store ----------
// The wrong-product red runs this driver from a copy of the product whose handler acknowledges
// the write without applying it; the import below is then the copy's own module.
let analysisHandler = null
try {
  const analysis = await import(pathToFileURL(join(ROOT, 'plugins', 'analysis', 'analysis.mjs')).href)
  const ctx = {
    commands: { register(spec) { analysisHandler = spec.handler } },
    tools: { register() {}, guard() {} },
    systemPrompt: { getSectionOrder() { return [] }, section() { return () => {} } },
    on() {}, get() { return undefined }, provide() {}, effect() {},
  }
  analysis.apply(ctx)
  check('analysis command handler is available', typeof analysisHandler === 'function', typeof analysisHandler)
} catch (error) {
  check('analysis command handler is available', false, error?.message ?? String(error))
}

// ---------- the isolated HTTP instance ----------
const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-') || name.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) {
      for (const path of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux64', 'chrome'), join(base, dir, 'chrome-linux', 'chrome')]) {
        if (existsSync(path)) return path
      }
    }
  }
  for (const path of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(path)) return path
  return undefined
})()
const html = `<!doctype html><html><head><meta charset="utf-8"><title>cross-session save stand</title>
<style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__CROSS_FACTORY__ = spec.factory } }</script>
<script src="/client.js"></script>
<script>
(function () {
  const remote = {
    workspaceFiles: {
      async read(sessionId, path) { const r = await fetch('/read?path=' + encodeURIComponent(path)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; const text = await r.text(); return { ok: true, value: { text, offset: 1, lines: text === '' ? 0 : text.split('\\n').length, eof: true } } },
      async list(sessionId, dir) { const r = await fetch('/list?dir=' + encodeURIComponent(dir)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; return { ok: true, value: { entries: await r.json(), truncated: false } } },
    },
    commands: { async execute(sessionId, command) { const r = await fetch('/command', { method: 'POST', body: String(command), headers: { 'content-type': 'text/plain' } }); if (!r.ok) return { ok: false, error: { code: 'command_failed' } }; return await r.json() } },
  }
  const factory = window.__CROSS_FACTORY__
  if (typeof factory !== 'function') { document.getElementById('root').textContent = 'stand: no factory'; return }
  const plugin = factory((id) => id === 'react' ? window.React : {})
  const captured = {}
  const ctx = {
    slots: { inject(name, fn) { const registered = fn(); if (name === 'main') captured.page = registered.component; return function () {} }, register(spec, component) { return { spec, component } } },
    remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: {}, logger: { warn() {}, info() {} },
  }
  plugin.apply(ctx)
  if (typeof captured.page !== 'function') { document.getElementById('root').textContent = 'stand: no main slot'; return }
  const sessionsById = { s1: { id: 's1', title: 'panel-owner-view', retainedBy: { mainView: 1 } } }
  const workspaces = [{ id: 'w1', title: 'panel-owner-view', sessionIds: ['s1'], updatedAt: '2026-12-06T12:00:00Z' }]
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, { remote, layout: ctx.layout, uiWorkspace: {}, useSessions: (s) => s({ byId: sessionsById }), useWorkspaces: (s) => s({ items: workspaces }) }))
})()
</script></body></html>`
const analysisCommands = []
const inside = (path) => {
  const full = normalize(join(TEMP, path))
  return full === normalize(TEMP) || full.startsWith(normalize(TEMP) + sep) ? full : null
}
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type }); response.end(body) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/favicon.ico') return send(204, 'text/plain', '')
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') {
    const full = inside(String(url.searchParams.get('path') ?? ''))
    if (full === null || !existsSync(full) || !statSync(full).isFile()) return send(404, 'text/plain', 'not found')
    return send(200, 'text/plain; charset=utf-8', readFileSync(full))
  }
  if (url.pathname === '/list') {
    const full = inside(String(url.searchParams.get('dir') ?? ''))
    if (full === null || !existsSync(full)) return send(404, 'text/plain', 'not found')
    return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(full, { withFileTypes: true }).map((entry) => ({ name: entry.name, type: entry.isDirectory() ? 'directory' : 'file' }))))
  }
  if (url.pathname === '/command') {
    let body = ''
    for await (const chunk of request) body += chunk
    if (body.startsWith('/analysis ')) {
      analysisCommands.push(body)
      if (typeof analysisHandler !== 'function') {
        return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: { kind: 'error', text: 'analysis: handler_missing; the stand has no command handler' } } }))
      }
      let outcome
      try {
        outcome = await analysisHandler({ rawInput: body.slice('/analysis '.length), agent: { session: { header: { cwd: TEMP } } } })
      } catch (error) {
        outcome = { kind: 'error', text: 'analysis: command_failed; ' + (error?.message ?? String(error)) }
      }
      return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: outcome } }))
    }
    return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } }))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}/`
notes.push(`stand: ${url} (own ephemeral port; live :3080 is not touched)`)

// ---------- browser measurement ----------
const playwright = (await import(new URL('../../../.tools/node_modules/playwright-core/index.js', import.meta.url).href)).default
const pageErrors = []
let browser = null
let saveCommands = 0
let savedNotice = 0
let session2Values = 0
let fileValues = 0
const ROW_TEXT_BEFORE = /правит требование и работает с планом/
const ROW_TEXT_AFTER = /сохранённое в одном проходе и прочитанное из другой сессии/
const readCard = () => {
  const editor = document.querySelector('.ps-reqeditor')
  if (editor === null) return { error: 'no editor' }
  return {
    text: editor.querySelector('textarea.ps-autogrow')?.value ?? '',
    tier: editor.querySelector('select')?.value ?? '',
    criteria: [...editor.querySelectorAll('.ps-criteria-edit input[type="text"]')].map((input) => input.value),
    status: editor.querySelector('.ps-status')?.innerText ?? '',
    evidence: editor.querySelector('.ps-sec .ps-evidence')?.innerText ?? (document.querySelector('.ps-reqeditor .ps-ev')?.innerText ?? ''),
  }
}
const openPanel = async (label) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  page.on('pageerror', (error) => pageErrors.push(`${label}: ${String(error)}`))
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(`${label} console: ${message.text()}`) })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-root', { timeout: 20000 })
  await page.waitForSelector('.ps-reqrow', { timeout: 20000 })
  return { context, page }
}
const openRequirement = async (page, rowText = ROW_TEXT_BEFORE) => {
  await page.locator('.ps-reqrow', { hasText: rowText }).first().click()
  await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
}
// A row carrying the NEW text exists only when the write really landed. The fallback keeps the
// read-back measurable on the wrong product: the card opens on the old values and the named
// checks fail with them, instead of the run dying on a locator timeout.
const readBackRequirement = async (page) => {
  try {
    await page.locator('.ps-reqrow', { hasText: ROW_TEXT_AFTER }).first().click({ timeout: 5000 })
  } catch {
    await openRequirement(page, ROW_TEXT_BEFORE)
    return
  }
  await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
}
try {
  if (CHROME === undefined) throw new Error('no Chromium binary found')
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

  // READINESS: the read path works and the copy still carries the original values BEFORE the
  // save, in a fresh context. A failure below therefore cannot be blamed on a broken stand.
  const before = await openPanel('session-0-before')
  await openRequirement(before.page)
  const beforeValues = await before.page.evaluate(readCard)
  await before.page.screenshot({ path: join(OUT, 'session1-baseline.png') })
  check('readiness: fresh context reads the record before the save',
    beforeValues.error === undefined && beforeValues.text === baselineRow.text && beforeValues.tier === baselineRow.tier && JSON.stringify(beforeValues.criteria) === JSON.stringify((baselineRow.criteria ?? []).map((entry) => entry.text)),
    JSON.stringify(beforeValues).slice(0, 400))
  await before.context.close()

  // THE SAVE: one owner pass edits text, weight and criteria, then saves. The criteria change
  // shows the product's warning first; the second click is the one write PX-AC-1 counts.
  const first = await openPanel('session-1-save')
  const page = first.page
  await openRequirement(page)
  const editor = page.locator('.ps-reqeditor')
  await editor.getByRole('textbox', { name: 'Requirement text' }).fill(NEW_TEXT)
  await editor.getByRole('combobox', { name: 'Weight', exact: true }).selectOption(NEW_TIER)
  await editor.getByRole('textbox', { name: 'Criterion text PX-AC-1' }).fill(NEW_CRITERION)
  const beforeCommands = analysisCommands.length
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const warned = await page.locator('.ps-warnline').innerText().catch(() => '')
  check('the criteria change warns before the write', /unverified/i.test(warned), warned.slice(0, 200))
  await page.getByRole('button', { name: 'Save and reset the proof' }).click()
  await page.waitForFunction(() => document.querySelector('.ps-reqeditor') === null, null, { timeout: 20000 })
  const notice = await page.locator('.ps-notice').allInnerTexts().catch(() => [])
  const badNotices = await page.locator('.ps-notice.bad').count().catch(() => 0)
  saveCommands = analysisCommands.length - beforeCommands
  // The card closes on success: the product sets a "saved" message but the closed card is no
  // longer rendered, so the visible success is the closed editor with no refusal. The record
  // itself is measured below and in the new context - that is the claim this case protects.
  savedNotice = badNotices === 0 ? 1 : 0
  check('the save closes the editor without a refusal', savedNotice === 1, `bad notices ${badNotices}, visible ${JSON.stringify(notice).slice(0, 200)}`)
  check('the save is one /analysis upsert', saveCommands === 1, `${saveCommands} command(s)`)
  await page.screenshot({ path: join(OUT, 'session1-saved.png') })
  await first.context.close()

  // THE NEW CONTEXT: a fresh browser context has no page memory of the save. It reads the record
  // through the panel's public read path (workspaceFiles.list/read over docs/analysis).
  const second = await openPanel('session-2-after')
  await readBackRequirement(second.page)
  const afterValues = await second.page.evaluate(readCard)
  await second.page.screenshot({ path: join(OUT, 'session2-after.png') })
  await second.context.close()
  check('new context sees the new text', afterValues.text === NEW_TEXT, JSON.stringify(afterValues.text).slice(0, 300))
  check('new context sees the new weight', afterValues.tier === NEW_TIER, JSON.stringify(afterValues.tier))
  check('new context sees the new criterion', Array.isArray(afterValues.criteria) && afterValues.criteria[0] === NEW_CRITERION, JSON.stringify(afterValues.criteria).slice(0, 300))
  session2Values = [afterValues.text === NEW_TEXT, afterValues.tier === NEW_TIER, Array.isArray(afterValues.criteria) && afterValues.criteria[0] === NEW_CRITERION].filter(Boolean).length

  // THE FILE: the same copy read directly, with no panel in the path. This is a different path:
  // it exposes the raw record (rev, history, fingerprint, trace) that the panel does not show.
  const fileRecord = JSON.parse(readFileSync(RECORD_COPY, 'utf8'))
  const fileRow = fileRecord.requirements.find((row) => row.id === REQUIREMENT)
  const fileText = fileRow?.text === NEW_TEXT
  const fileTier = fileRow?.tier === NEW_TIER
  const fileCriterion = Array.isArray(fileRow?.criteria) && fileRow.criteria[0]?.text === NEW_CRITERION
  const fileRev = fileRecord.rev === baseline.rev + 1
  check('the record file carries the new text', fileText, JSON.stringify(fileRow?.text)?.slice(0, 300))
  check('the record file carries the new weight', fileTier, JSON.stringify(fileRow?.tier))
  check('the record file carries the new criterion', fileCriterion, JSON.stringify(fileRow?.criteria?.[0])?.slice(0, 300))
  check('the record file is one revision forward', fileRev, `rev ${fileRecord.rev}, expected ${baseline.rev + 1}`)
  fileValues = [fileText, fileTier, fileCriterion].filter(Boolean).length
  notes.push(`file path: ${RECORD_COPY} is read as raw JSON (rev ${baseline.rev} -> ${fileRecord.rev}); the panel path renders the same record through workspaceFiles.read and never exposes rev/history/fingerprint`)
  notes.push(`save command: ${analysisCommands.length === 0 ? 'none' : analysisCommands[analysisCommands.length - 1].slice(0, 400)}`)
  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (error) {
  check('driver completed', false, error?.message ?? String(error))
} finally {
  try { if (browser !== null) await browser.close(); server.close(); rmSync(TEMP, { recursive: true, force: true }) } catch { /* best effort */ }
}
process.exit(summarize({ saveCommands, savedNotice, session2Values, fileValues, pageErrors: pageErrors.length }))
