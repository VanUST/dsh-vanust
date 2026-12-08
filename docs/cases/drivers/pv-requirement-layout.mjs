// Acceptance driver: the requirement editor and the plan screen keep the list reachable and the
// fields unclipped at 1499x1126 and 1280x1126, with a long requirement text, and one save is
// observable in the browser. This is the LAYOUT layer the old JSX-text driver never measured.
//
// Oracle: docs/analysis/panel-owner-view.json R-3 (REQ-357), criterion PX-AC-2, and
// docs/OWNER-BRIEF.md ("## Панель состояния"): "Экран требования и плана не перекрывает список
// и не обрезает поля на окне 1499×1126 и уже: длинное содержимое прокручивается внутри своей
// области." The rule the case must catch: a floating layer over a field, or a field clipped by
// its own box, while the field text is unchanged.
//
// STAND: an isolated HTTP stand on demo data, never the live :3080 and never the real analysis
// records. The server sends the REAL product bundle (plugins/project-state-panel/client.js) and
// the REAL React/ReactDOM bytes; the page mounts the real ProjectStatePage through its slot, and
// the requirement text, plan and record ids are fixture values written into a temporary tree.
// The save path is the product's own saveRequirement -> editAnalysisRequirement: the POST it
// makes is recorded by the stand. No product file, projection or owner record is written.
//
// ARTIFACTS: requirements-<w>x1126.png, plan-<w>x1126.png under CASE_ARTIFACTS.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, normalize, sep } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const OUT = process.env.CASE_ARTIFACTS !== undefined && process.env.CASE_ARTIFACTS !== ''
  ? process.env.CASE_ARTIFACTS
  : join(ROOT, '.tmp', 'pv-requirement-layout')
const PANEL = join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const LONG_TEXT = 'Демонстрационный длинный текст требования. '.repeat(70)
const SIZES = [{ w: 1499, h: 1126 }, { w: 1280, h: 1126 }]
const results = []
const notes = []
const check = (name, passed, detail = '') => {
  results.push({ name, passed: passed === true, detail: String(detail).slice(0, 700) })
  console.log(`${passed === true ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' :: ' + String(detail).slice(0, 300)}`)
}
mkdirSync(OUT, { recursive: true })

// ---------- fixture tree: demo data only ----------
const TEMP = mkdtempSync(join(tmpdir(), 'pv-layout-tree-'))
mkdirSync(join(TEMP, 'state', 'views'), { recursive: true })
mkdirSync(join(TEMP, 'docs', 'analysis'), { recursive: true })
const fixtureRequirement = (id, status, tier, text, criteria) => ({
  id, kind: 'FR', text, acceptance: criteria.map((entry) => entry.text), status, tier,
  capability: 'Демонстрационная возможность: владелец правит требование и видит план на одном экране.',
  source: { by: 'owner', quote: 'демонстрационная цитата владельца' },
  criteria: criteria.map((entry) => ({ id: entry.id, text: entry.text })),
  deferral: null, ownerQuote: '', replacedBy: '', draft: false,
})
const record = {
  schemaVersion: 1, id: 'layout-fixture', rev: 7, status: 'ready',
  createdAt: '2026-12-06T00:00:00Z', updatedAt: '2026-12-06T00:00:00Z', updatedBy: 'fixture',
  title: 'Демонстрационная запись раскладки',
  human: { what: 'Демонстрационное требование раскладки.', why: 'Проверить, что поле и список не перекрыты.', status: 'проверяется', fromYou: 'демонстрационный ввод' },
  requirements: [
    fixtureRequirement('R-3', 'proven', 'must', 'Демонстрационное требование: владелец правит требование и работает с планом на одном экране, подписи на его языке, а список и план не перекрыты.', [
      { id: 'PX-AC-1', text: 'Правка трёх полей — один проход и одно сохранение.' },
      { id: 'PX-AC-2', text: 'На 1499×1126 и 1280 px ни одно поле не обрезано и список не перекрыт.' },
      { id: 'PX-AC-3', text: 'Подписи и сообщения экрана — на русском.' },
    ]),
    fixtureRequirement('R-4', 'unverified', 'normal', 'Демонстрационное второе требование: длинная строка списка не должна прятаться под редактором.', [
      { id: 'R4-AC-1', text: 'Вторая строка списка видна и достижима.' },
    ]),
    fixtureRequirement('R-5', 'unverified', 'backlog', 'Демонстрационное третье требование: список остаётся списком, пока открыт редактор.', [
      { id: 'R5-AC-1', text: 'Третья строка списка видна.' },
    ]),
  ],
  architecture: [], data: [], contracts: [], invariants: [], decisions: [], openQuestions: [],
  sizing: {}, trace: [], pendingImpacts: [], fingerprint: 'a'.repeat(64), history: [],
}
writeFileSync(join(TEMP, 'docs', 'analysis', 'layout-fixture.json'), JSON.stringify(record))
writeFileSync(join(TEMP, 'state', 'views', 'index.json'), JSON.stringify({
  schemaVersion: 1, lastSeq: 1, generatedAt: '2026-12-06T00:00:00Z', quarantine: [],
  counts: { reqs: 3, tasks: 0, tests: 0, decisions: 0 }, debt: { items: [] }, drift: null, mutation: null,
  reqs: [{ id: 'REQ-900', title: 'Демонстрационное требование', status: 'proven', initiative: 'layout-fixture', requirementId: 'R-3', tasks: [], tests: [], decisions: [] }],
  initiatives: [], tasks: [], tests: [], decisions: [],
}))
const planGroup = (initiative, requirements) => ({ id: 'proven', label: 'Proven', requirements })
const initiatives = Array.from({ length: 12 }, (_, at) => ({
  id: at === 0 ? 'layout-fixture' : 'layout-fixture-' + at,
  title: 'Демонстрационная инициатива ' + (at + 1),
  order: at, status: 'ready',
  counts: { requirements: at === 0 ? 3 : 1, confirmed: 1, inDebt: 0, proven: 1, unverified: at === 0 ? 2 : 0, violated: 0, deferred: 0, backlog: 0, closed: 0 },
  groups: [planGroup(at === 0 ? 'layout-fixture' : 'layout-fixture-' + at, [{ id: at === 0 ? 'R-3' : 'R-' + (10 + at), title: 'Строка плана ' + (at + 1), status: at === 0 ? 'proven' : 'unverified', debt: false }])],
  openTasks: [],
}))
writeFileSync(join(TEMP, 'state', 'views', 'coverage.json'), JSON.stringify({ schemaVersion: 1, complete: true, inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, requirements: [{ initiative: 'layout-fixture', requirementId: 'R-3' }], rows: [], unresolved: [] }))
writeFileSync(join(TEMP, 'state', 'views', 'counters.json'), JSON.stringify({ schemaVersion: 1, lastSeq: 1, tasks: { unfinished: 0, active: 0 }, requirements: { unverified: 2, proven: 1, violated: 0, deferred: 0 }, debt: null, drift: null }))
writeFileSync(join(TEMP, 'state', 'views', 'plan.json'), JSON.stringify({
  schemaVersion: 1, complete: true, generatedAt: '2026-12-06T00:00:00Z',
  inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [],
  counts: { requirements: 14, confirmed: 2, inDebt: 0, proven: 2, unverified: 12, violated: 0, deferred: 0, backlog: 0, closed: 0, nearestDeferral: null },
  initiatives, openTasks: [], decisions: [], drafts: [], archived: [], withoutProof: [], provenWithoutCapability: [],
}))
notes.push('ficture: docs/analysis/layout-fixture.json, state/views/index.json and plan.json are demo values written into ' + TEMP)
notes.push('real path: the product bundle and the save command are the workspace bytes; no owner record is read or written')

// ---------- isolated stand ----------
const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-') || name.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) {
      for (const path of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux', 'chrome')]) {
        if (existsSync(path)) return path
      }
    }
  }
  for (const path of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(path)) return path
  return undefined
})()
const html = `<!doctype html><html><head><meta charset="utf-8"><title>requirement layout stand</title>
<style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__LAYOUT_FACTORY__ = spec.factory } }</script>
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
  const factory = window.__LAYOUT_FACTORY__
  if (typeof factory !== 'function') { document.getElementById('root').textContent = 'stand: no factory'; return }
  const plugin = factory((id) => id === 'react' ? window.React : {})
  const captured = {}
  const ctx = {
    slots: { inject(name, fn) { const registered = fn(); if (name === 'main') captured.page = registered.component; return function () {} }, register(spec, component) { return { spec, component } } },
    remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: {}, logger: { warn() {}, info() {} },
  }
  plugin.apply(ctx)
  if (typeof captured.page !== 'function') { document.getElementById('root').textContent = 'stand: no main slot'; return }
  const sessionsById = { s1: { id: 's1', title: 'layout-fixture', retainedBy: { mainView: 1 } } }
  const workspaces = [{ id: 'w1', title: 'layout-fixture', sessionIds: ['s1'], updatedAt: '2026-12-06T12:00:00Z' }]
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, { remote, layout: ctx.layout, uiWorkspace: {}, useSessions: (s) => s({ byId: sessionsById }), useWorkspaces: (s) => s({ items: workspaces }) }))
})()
</script></body></html>`
const analysisCommands = []
const inside = (path) => { const full = normalize(join(TEMP, path)); return full === normalize(TEMP) || full.startsWith(normalize(TEMP) + sep) ? full : null }
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type }); response.end(body) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/favicon.ico') return send(204, 'text/plain', '')
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') { const full = inside(String(url.searchParams.get('path') ?? '')); if (full === null || !existsSync(full) || !statSync(full).isFile()) return send(404, 'text/plain', 'not found'); return send(200, 'text/plain; charset=utf-8', readFileSync(full)) }
  if (url.pathname === '/list') { const full = inside(String(url.searchParams.get('dir') ?? '')); if (full === null || !existsSync(full)) return send(404, 'text/plain', 'not found'); return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(full, { withFileTypes: true }).map((entry) => ({ name: entry.name, type: entry.isDirectory() ? 'directory' : 'file' })))) }
  if (url.pathname === '/command') {
    let body = ''
    for await (const chunk of request) body += chunk
    if (body.startsWith('/analysis ')) {
      analysisCommands.push(body)
      return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: { kind: 'success', text: '{"ok":true,"rev":8}' } } }))
    }
    return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } }))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}/`

// ---------- the measurement ----------
const measureEditor = () => {
  const editor = document.querySelector('.ps-reqeditor')
  if (editor === null) return { error: 'no editor' }
  const er = editor.getBoundingClientRect()
  const list = document.querySelector('.ps-reqlist')
  const rows = [...document.querySelectorAll('.ps-reqrow')]
  const selected = rows.find((row) => row.getAttribute('aria-expanded') === 'true') ?? null
  let overlap = 0
  for (const row of rows) {
    if (row === selected) continue
    const b = row.getBoundingClientRect()
    if (b.width > 0 && !(b.right < er.left || b.left > er.right || b.bottom < er.top || b.top > er.bottom)) overlap += 1
  }
  const fields = [...editor.querySelectorAll('textarea, input, select')].filter((field) => field.getClientRects().length > 0 && field.offsetWidth > 0 && field.offsetHeight > 0 && field.closest('details:not([open])') === null)
  let covered = 0
  let clipped = 0
  const detail = []
  for (const field of fields) {
    const r0 = field.getBoundingClientRect()
    const delta = (r0.top + r0.height / 2) - (er.top + er.height / 2)
    editor.scrollTop = Math.max(0, editor.scrollTop + delta)
    const r = field.getBoundingClientRect()
    const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2)
    const cy = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 2)
    const hit = document.elementFromPoint(cx, cy)
    const label = field.closest('label')
    const reachable = hit === field || field.contains(hit) || (hit !== null && label !== null && label.contains(hit))
    const inside = r.top >= er.top - 1 && r.bottom <= er.bottom + 1 && r.left >= er.left - 1 && r.right <= er.right + 1
    const name = label === null ? field.tagName.toLowerCase() : String(label.querySelector('span')?.textContent ?? field.tagName.toLowerCase())
    if (reachable !== true) { covered += 1; detail.push(name + ' covered by ' + String(hit === null ? 'nothing' : (hit.getAttribute?.('data-wrong-product') ?? hit.className ?? hit.tagName))) }
    if (inside !== true || r.right > innerWidth + 1 || r.width < 24) { clipped += 1; detail.push(name + ' clipped at ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)) }
  }
  const textarea = editor.querySelector('textarea')
  const ta = textarea === null ? null : { clientHeight: textarea.clientHeight, scrollHeight: textarea.scrollHeight, overflowY: getComputedStyle(textarea).overflowY }
  editor.scrollTop = 0
  const sh = editor.scrollHeight
  const ch = editor.clientHeight
  const pageY = window.scrollY
  editor.scrollTop = Math.min(120, Math.max(0, sh - ch))
  const innerScrolled = editor.scrollTop > 0
  const pageStayed = window.scrollY === pageY
  const listRect = list === null ? null : list.getBoundingClientRect()
  const selectedRect = selected === null ? null : selected.getBoundingClientRect()
  return {
    fields: fields.length, covered, clipped, overlap, detail,
    listVisible: listRect !== null && listRect.width > 0 && listRect.height > 0,
    selectedVisible: selectedRect !== null && selectedRect.top >= 0 && selectedRect.bottom <= innerHeight,
    editor: { scrollHeight: sh, clientHeight: ch, innerScrolled, pageStayed },
    textarea: ta,
  }
}
const measurePlan = () => {
  const main = document.querySelector('.ps-main')
  const plan = document.querySelector('.ps-plan')
  if (plan === null) return { error: 'no plan' }
  const pageY = window.scrollY
  let moved = false
  let scrollable = false
  if (main !== null) {
    scrollable = main.scrollHeight > main.clientHeight + 1
    if (scrollable) { main.scrollTop = Math.min(120, main.scrollHeight - main.clientHeight); moved = main.scrollTop > 0 }
  }
  return {
    plan: Math.round(plan.getBoundingClientRect().width),
    right: Math.round(plan.getBoundingClientRect().right),
    horizontal: document.scrollingElement.scrollWidth <= innerWidth + 1,
    main: main === null ? null : { scrollHeight: main.scrollHeight, clientHeight: main.clientHeight, scrollable, moved },
    pageStayed: window.scrollY === pageY,
  }
}

const playwright = (await import(new URL('../../../.tools/node_modules/playwright-core/index.js', import.meta.url).href)).default
let browser = null
const pageErrors = []
try {
  if (CHROME === undefined) throw new Error('no Chromium binary found')
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  let saveCommands = 0
  let savedNotice = 0
  let chromeObserved = ''
  for (const size of SIZES) {
    const context = await browser.newContext({ viewport: { width: size.w, height: size.h } })
    const page = await context.newPage()
    page.on('pageerror', (error) => pageErrors.push(String(error)))
    page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()) })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.ps-root', { timeout: 20000 })
    await page.waitForSelector('.ps-reqrow', { timeout: 20000 })
    check(`${size.w}x${size.h}: the list renders`, (await page.locator('.ps-reqrow').count()) >= 3, `${await page.locator('.ps-reqrow').count()} rows`)
    await page.locator('.ps-reqrow', { hasText: 'R-3' }).first().click()
    await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
    await page.locator('.ps-reqeditor textarea').first().fill(LONG_TEXT, { force: true })
    await page.waitForTimeout(250)
    const m = await page.evaluate(measureEditor)
    if (m.error !== undefined) { check(`${size.w}x${size.h}: editor measured`, false, m.error); await context.close(); continue }
    check(`${size.w}x${size.h}: fields measurable`, m.fields >= 4, `${m.fields} fields`)
    check(`${size.w}x${size.h}: no field covered`, m.covered === 0, m.detail.join('; ') || 'every field hit-tests to itself')
    check(`${size.w}x${size.h}: no field clipped`, m.clipped === 0, m.detail.join('; ') || 'every field inside the editor and viewport')
    check(`${size.w}x${size.h}: list not overlapped by the editor`, m.overlap === 0 && m.listVisible, `overlap ${m.overlap}, list visible ${m.listVisible}`)
    check(`${size.w}x${size.h}: selected row visible`, m.selectedVisible, String(m.selectedVisible))
    check(`${size.w}x${size.h}: long text scrolls inside the textarea`, m.textarea !== null && m.textarea.clientHeight <= 330 && m.textarea.scrollHeight > m.textarea.clientHeight + 40 && m.textarea.overflowY !== 'visible', JSON.stringify(m.textarea))
    check(`${size.w}x${size.h}: the editor scrolls inside itself, the page does not move`, m.editor.scrollHeight > m.editor.clientHeight && m.editor.innerScrolled === true && m.editor.pageStayed === true, JSON.stringify(m.editor))
    const saveLabel = await page.evaluate(() => document.querySelector('.ps-reqeditor-foot button.primary')?.innerText ?? '')
    await page.evaluate(() => { const editor = document.querySelector('.ps-reqeditor'); if (editor !== null) editor.scrollTop = 0 })
    await page.screenshot({ path: join(OUT, `requirements-${size.w}x${size.h}.png`) })
    if (size.w === 1499) {
      const before = analysisCommands.length
      await page.locator('.ps-reqeditor-foot button.primary').click()
      await page.waitForTimeout(700)
      saveCommands = analysisCommands.length - before
      let op = null
      try { op = saveCommands === 1 ? JSON.parse(analysisCommands[analysisCommands.length - 1].slice('/analysis '.length)) : null } catch { op = null }
      const notice = await page.locator('.ps-notice').innerText().catch(() => '')
      savedNotice = (await page.locator('.ps-reqeditor').count()) === 0 ? 1 : 0
      check('save: one /analysis upsert carries the edit', saveCommands === 1 && op?.op === 'upsert' && op?.initiative === 'layout-fixture' && JSON.stringify(op?.patch ?? '').includes('Демонстрационный длинный текст'), `commands ${saveCommands}, op ${JSON.stringify(op?.op)}, initiative ${JSON.stringify(op?.initiative)}`)
      check('save: the card closes and the list stays', savedNotice === 1 && (await page.locator('.ps-reqrow').count()) >= 3, `card closed ${savedNotice === 1}, rows ${await page.locator('.ps-reqrow').count()}, notice ${notice.replace(/\n/g, ' | ').slice(0, 80)}`)
      await page.waitForTimeout(300)
    }
    await page.locator('.ps-mode', { hasText: /^(Plan|План)$/ }).first().click()
    await page.waitForSelector('.ps-plan', { timeout: 10000 })
    const planHeading = await page.evaluate(() => document.querySelector('.ps-planh')?.innerText ?? '')
    chromeObserved = `save="${saveLabel}" planHeading="${planHeading}"`
    const p = await page.evaluate(measurePlan)
    if (p.error !== undefined) { check(`${size.w}x${size.h}: plan measured`, false, p.error); await context.close(); continue }
    check(`${size.w}x${size.h}: plan has no horizontal clipping`, p.horizontal === true && p.right <= size.w + 1, `plan right ${p.right} of ${size.w}, horizontal ${p.horizontal}`)
    check(`${size.w}x${size.h}: a long plan scrolls inside the panel`, p.main !== null && p.main.scrollable === true && p.main.moved === true && p.pageStayed === true, JSON.stringify(p.main))
    await page.screenshot({ path: join(OUT, `plan-${size.w}x${size.h}.png`) })
    await context.close()
  }
  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
  notes.push('chrome language observed: ' + chromeObserved + ' (not claimed as PX-AC-3)')
  notes.push('save effect: ' + String(saveCommands) + ' /analysis command(s), visible notice ' + String(savedNotice))
} catch (error) {
  check('driver completed', false, error?.message ?? String(error))
} finally {
  try { if (browser !== null) await browser.close(); server.close(); rmSync(TEMP, { recursive: true, force: true }) } catch { /* best effort */ }
}
const failed = results.filter((entry) => entry.passed !== true)
const pass = results.length - failed.length
const summary = {
  metrics: {
    checks: results.length, pass, fail: failed.length,
    fieldsCovered: results.filter((entry) => /no field covered/.test(entry.name) && entry.passed !== true).length,
    fieldsClipped: results.filter((entry) => /no field clipped/.test(entry.name) && entry.passed !== true).length,
    listOverlap: results.filter((entry) => /list not overlapped/.test(entry.name) && entry.passed !== true).length,
    saveCommands: results.some((entry) => /save: one \/analysis/.test(entry.name) && entry.passed === true) ? 1 : 0,
    pageErrors: pageErrors.length,
  },
  coveredCriterionIds: ['PX-AC-2'],
  notes: notes.join(' | '),
  artifacts: ['requirements-1499x1126.png', 'requirements-1280x1126.png', 'plan-1499x1126.png', 'plan-1280x1126.png'],
}
console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
