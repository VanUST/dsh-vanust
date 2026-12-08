// Acceptance driver: after Save the owner SEES the confirmation. The card closes as before, and
// the success message survives it as a visible role=status element at the mode header; the save
// stays one /analysis upsert, the record file moves one revision, and a fresh browser context
// reads the saved text. This is the AC-1 layer of task-mxel1zue-a4r591: the defect was that
// reqNotice was rendered only inside the card that the save closes.
//
// Oracle: task-mxel1zue-a4r591 AC-1 "После Save подтверждение видно и не исчезает вместе с
// карточкой" and AC-2 "Одно сохранение — один /analysis upsert; карточка закрывается; запись
// читается из другой сессии"; docs/analysis/panel-owner-view.json R-3 (REQ-357). The defect the
// case must catch: a save that closes the card and leaves no visible confirmation. The review
// findings F1/F2 are encoded: the visible notice is AWAITED with a bounded time, never read at
// once after the card closes, and the always-mounted hidden announcer (role=status, first paint)
// must carry the same sentence - that is the F1 fix for screen readers.
//
// STAND: an isolated HTTP instance on its own ephemeral port, never the live :3080 and never the
// real records. It copies docs/analysis/panel-owner-view.json and state/ into a temporary tree,
// serves the REAL product bundle (plugins/project-state-panel/client.js) and the REAL React/ReactDOM
// bytes, and runs the REAL /analysis command handler and store with the temporary tree as the
// session cwd. The page mounts the real ProjectStatePage through its slot. No product file,
// projection or owner record is written.
//
// ARTIFACTS: notice-visible.png, requirements-after-save.png under CASE_ARTIFACTS.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const OUT = process.env.CASE_ARTIFACTS !== undefined && process.env.CASE_ARTIFACTS !== ''
  ? process.env.CASE_ARTIFACTS
  : join(ROOT, '.tmp', 'pv-save-confirmation')
const PANEL = join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const INITIATIVE = 'panel-owner-view'
const REQUIREMENT = 'R-3'
const NEW_TEXT = 'Требование R-3: подтверждение сохранения видно после закрытия карточки.'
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
      noticeVisible: extra.noticeVisible ?? 0,
      announcerPhrase: extra.announcerPhrase ?? 0,
      pageErrors: extra.pageErrors ?? 0,
    },
    coveredCriterionIds: ['AC-1', 'AC-2'],
    notes: notes.join(' | '),
    artifacts: ['notice-visible.png', 'requirements-after-save.png'],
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

// ---------- the temporary instance: one real record and the projections ----------
const TEMP = mkdtempSync(join(tmpdir(), 'pv-save-confirmation-'))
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
const html = `<!doctype html><html><head><meta charset="utf-8"><title>save confirmation stand</title>
<style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__NOTICE_FACTORY__ = spec.factory } }</script>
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
  const factory = window.__NOTICE_FACTORY__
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
let noticeVisible = 0
let announcerPhrase = 0
const ROW_BEFORE = /правит требование и работает с планом/
const ROW_AFTER = /подтверждение сохранения видно после закрытия карточки/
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
const openRequirement = async (page, rowText = ROW_BEFORE) => {
  await page.locator('.ps-reqrow', { hasText: rowText }).first().click()
  await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
}
try {
  if (CHROME === undefined) throw new Error('no Chromium binary found')
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

  const first = await openPanel('session-1-save')
  const page = first.page
  await openRequirement(page)
  const baselineText = await page.locator('.ps-reqeditor textarea.ps-autogrow').inputValue()
  check('readiness: the panel opens the record and its editor',
    baselineText === baselineRow.text && (await page.locator('.ps-reqeditor').count()) === 1,
    JSON.stringify(baselineText).slice(0, 300))
  await page.locator('.ps-reqeditor textarea.ps-autogrow').fill(NEW_TEXT)
  const beforeCommands = analysisCommands.length
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.ps-reqeditor') === null, null, { timeout: 20000 })
  saveCommands = analysisCommands.length - beforeCommands
  check('the save is one /analysis upsert', saveCommands === 1, `${saveCommands} command(s)`)
  check('the card closes after the save', (await page.locator('.ps-reqeditor').count()) === 0, 'editor still open')

  // F2: THE NOTICE IS AWAITED, NOT READ AT ONCE. The save closes the card and re-reads the
  // record; the confirmation appears in a later render. A bounded wait is the check; an
  // immediate count would measure the gap, not the product.
  const notice = page.locator('.ps-notice[role="status"]')
  let appeared = false
  try {
    await page.waitForSelector('.ps-notice[role="status"]', { state: 'visible', timeout: 10000 })
    appeared = true
  } catch { appeared = false }
  const noticeCount = await notice.count()
  const visible = appeared && noticeCount > 0 ? await notice.first().isVisible() : false
  const noticeText = visible ? (await notice.first().innerText()).replace(/\n/g, ' | ') : ''
  const insideCard = visible ? await notice.first().evaluate((element) => element.closest('.ps-reqeditor') !== null) : null
  const role = visible ? await notice.first().getAttribute('role') : null
  noticeVisible = visible && /saved/i.test(noticeText) && noticeText.includes(REQUIREMENT) && insideCard === false && role === 'status' ? 1 : 0
  check('the confirmation is visible after the card closes', noticeVisible === 1,
    `appeared ${appeared}, count ${noticeCount}, visible ${visible}, role ${String(role)}, insideCard ${String(insideCard)}, text ${JSON.stringify(noticeText).slice(0, 240)}`)

  // F1: THE ANNOUNCER EXISTS FROM THE FIRST PAINT. A live region created together with its text
  // is not reliably announced; the same sentence must ride the always-mounted hidden announcer.
  const announcer = page.locator('.ps-visually-hidden[role="status"]')
  let announced = false
  try {
    await page.waitForFunction(() => {
      const nodes = [...document.querySelectorAll('.ps-visually-hidden[role="status"]')]
      return nodes.some((node) => /Requirement R-3 saved/.test(String(node.textContent ?? '')))
    }, null, { timeout: 10000 })
    announced = true
  } catch { announced = false }
  const announcerCount = await announcer.count()
  const announcerText = announcerCount > 0 ? String(await announcer.first().textContent() ?? '') : ''
  const expectedPhrase = `Requirement ${REQUIREMENT} saved in ${INITIATIVE}.`
  // The announcer must carry the success phrase; when the visible notice is present, the two
  // copies must be the same sentence (no second wording, no drift between eye and screen reader).
  const samePhrase = announced && announcerText.includes(expectedPhrase) && (visible === false || announcerText.trim() === noticeText.trim())
  announcerPhrase = samePhrase ? 1 : 0
  check('the hidden announcer carries the same confirmation', announcerPhrase === 1,
    `announcer count ${announcerCount}, announced ${announced}, text ${JSON.stringify(announcerText).slice(0, 240)}, visible ${JSON.stringify(noticeText).slice(0, 240)}`)
  await page.screenshot({ path: join(OUT, 'notice-visible.png') })
  await page.waitForTimeout(900)
  const stillVisible = (await notice.count()) > 0 && await notice.first().isVisible()
  const stillClosed = (await page.locator('.ps-reqeditor').count()) === 0
  check('the confirmation does not disappear with the card', stillVisible && stillClosed, `visible ${stillVisible}, card closed ${stillClosed}`)
  await page.screenshot({ path: join(OUT, 'requirements-after-save.png') })
  await first.context.close()

  // THE SAVE IS REAL: the copied record moves one revision, and a fresh context reads the text.
  const fileRecord = JSON.parse(readFileSync(RECORD_COPY, 'utf8'))
  const fileRow = fileRecord.requirements.find((row) => row.id === REQUIREMENT)
  check('the record file carries the saved text', fileRow?.text === NEW_TEXT, JSON.stringify(fileRow?.text).slice(0, 300))
  check('the record file is one revision forward', fileRecord.rev === baseline.rev + 1, `rev ${fileRecord.rev}, expected ${baseline.rev + 1}`)
  const second = await openPanel('session-2-read')
  await openRequirement(second.page, ROW_AFTER)
  const readBack = await second.page.locator('.ps-reqeditor textarea.ps-autogrow').inputValue()
  await second.context.close()
  check('a fresh browser context reads the saved text', readBack === NEW_TEXT, JSON.stringify(readBack).slice(0, 300))

  notes.push(`save command: ${analysisCommands.length === 0 ? 'none' : analysisCommands[analysisCommands.length - 1].slice(0, 400)}`)
  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (error) {
  check('driver completed', false, error?.message ?? String(error))
} finally {
  try { if (browser !== null) await browser.close(); server.close(); rmSync(TEMP, { recursive: true, force: true }) } catch { /* best effort */ }
}
process.exit(summarize({ saveCommands, noticeVisible, announcerPhrase, pageErrors: pageErrors.length }))
