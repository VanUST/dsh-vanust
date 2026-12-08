// R-1 acceptance driver: a requirement card and its text stay inside the main column on a narrow
// window. The current client.js is served to a real Chromium on a static stand; the red tree
// serves the client from git HEAD (70212fca…) with the same state/views and records.
//
// Oracle: docs/analysis/panel-owner-view.json R-1 (the card shows proof; the text is readable
// without horizontal scrolling) and the owner's report: the card text was cut at the right edge on
// 1437x1084. Expected: no card crosses the main column in any state, and the page has no
// horizontal scroll; the meta lines wrap (white-space: normal).
//
// Usage: node docs/cases/drivers/pv-requirement-card-width.mjs
//        PANEL=<old client.js> node ...   (the wrong-product tree names its own client)
// States: the owner's window 1437x1084 (CSS px), the same at 125% screen scaling
// (CSS 1150x867), 1499x1126 and 1280x1084. Each state opens EVERY requirement in turn, because
// the cut depends on the longest non-wrapping meta line of the open requirement.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join, normalize, sep } from 'node:path'

const STAND = `<!doctype html><html><head><meta charset="utf-8"><title>panel layout stand</title>
<style>html,body,#root{height:100%;margin:0}body{overflow:hidden}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__PANEL_FACTORY__ = spec.factory } }</script>
<script src="/client.js"></script>
<script>
(function () {
  const remote = {
    workspaceFiles: {
      async read(sessionId, path) { const r = await fetch('/read?path=' + encodeURIComponent(path)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; const text = await r.text(); return { ok: true, value: { text, offset: 1, lines: text === '' ? 0 : text.split('\\n').length, eof: true } } },
      async list(sessionId, dir) { const r = await fetch('/list?dir=' + encodeURIComponent(dir)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; return { ok: true, value: { entries: await r.json(), truncated: false } } },
    },
    commands: { async execute() { return { ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } } } },
  }
  const factory = window.__PANEL_FACTORY__
  const plugin = factory((id) => id === 'react' ? window.React : {})
  const captured = {}
  const ctx = { slots: { inject(name, fn) { const r = fn(); if (name === 'main') captured.page = r.component; return function () {} }, register(spec, component) { return { spec, component } } }, remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: {}, logger: { warn() {}, info() {} } }
  plugin.apply(ctx)
  const sessionsById = { s1: { id: 's1', title: 'panel-layout', retainedBy: { mainView: 1 } } }
  const workspaces = [{ id: 'w1', title: 'panel-layout', sessionIds: ['s1'], updatedAt: '2026-12-08T12:00:00Z' }]
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, { remote, layout: ctx.layout, uiWorkspace: {}, useSessions: (s) => s({ byId: sessionsById }), useWorkspaces: (s) => s({ items: workspaces }) }))
})()
</script></body></html>`
const ROOT = join(import.meta.dirname, '..', '..', '..')
const PANEL = process.env.PANEL ?? join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(ROOT, '.tmp', 'pv-requirement-card-width')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const STATES = [
  { name: 'owner-1437x1084', width: 1437, height: 1084, dpr: 1 },
  { name: 'owner-1437x1084-at-125pct', width: 1150, height: 867, dpr: 1.25 },
  { name: '1499x1126', width: 1499, height: 1126, dpr: 1 },
  { name: '1280x1084', width: 1280, height: 1084, dpr: 1 },
]
mkdirSync(OUT, { recursive: true })
const panelSha = createHash('sha256').update(readFileSync(PANEL)).digest('hex')

const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell-') || n.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) for (const p of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux64', 'chrome'), join(base, dir, 'chrome-linux', 'chrome')]) if (existsSync(p)) return p
  }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(p)) return p
  return undefined
})()
const html = STAND
const inside = (path) => { const full = normalize(join(ROOT, path)); return full === normalize(ROOT) || full.startsWith(normalize(ROOT) + sep) ? full : null }
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); response.end(body) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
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
    return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(full, { withFileTypes: true }).map((e) => ({ name: e.name, type: e.isDirectory() ? 'directory' : 'file' }))))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port + '/'

// in-page measurement of the current state (one requirement open or none)
const probe = () => {
  const main = document.querySelector('.ps-main')
  const list = document.querySelector('.ps-reqlist')
  const editor = document.querySelector('.ps-reqeditor')
  const rows = [...document.querySelectorAll('.ps-reqrow')]
  const mr = main.getBoundingClientRect()
  const contentRight = mr.right - parseFloat(getComputedStyle(main).paddingRight || '0') - (main.offsetWidth - main.clientWidth)
  const over = (el) => (el === null ? 0 : Math.round(el.scrollWidth - el.clientWidth))
  const rowOut = rows.map((row) => { const r = row.getBoundingClientRect(); return { right: Math.round(r.right), over: Math.round(r.right - contentRight) } })
  const worstRow = rowOut.reduce((a, b) => (b.over > a.over ? b : a), { right: 0, over: -1e9 })
  const titleLines = editor === null ? null : [...editor.querySelectorAll('.ps-meta')].map((el) => { const r = el.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(el).lineHeight || '16'); return { h: Math.round(r.height), lines: Math.round(r.height / lh), w: Math.round(r.width), ws: getComputedStyle(el).whiteSpace, text: (el.textContent || '').trim().slice(0, 30) } })
  const clipped = [...document.querySelectorAll('.ps-reqrow *, .ps-reqeditor *')]
    .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && !['auto', 'scroll'].includes(getComputedStyle(el).overflowX))
    .slice(0, 5)
    .map((el) => ({ cls: (el.className || '').toString().slice(0, 40), s: el.scrollWidth, c: el.clientWidth, ws: getComputedStyle(el).whiteSpace, text: (el.textContent || '').trim().slice(0, 30) }))
  return {
    main: { w: Math.round(mr.width), client: main.clientWidth, scroll: main.scrollWidth, over: over(main) },
    list: { w: Math.round(list.getBoundingClientRect().width), client: list.clientWidth, scroll: list.scrollWidth, over: over(list) },
    editor: editor === null ? null : { w: Math.round(editor.getBoundingClientRect().width), client: editor.clientWidth, scroll: editor.scrollWidth, over: over(editor) },
    worstRow, cardOver: Math.max(0, worstRow.over), clipped, metas: titleLines,
    doc: { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth },
  }
}

const playwright = (await import(new URL('file://' + join(ROOT, '.tools/node_modules/playwright-core/index.js')).href)).default
const report = { panel: PANEL, panelSha, states: [], consoleErrors: [], pageErrors: [] }
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
if (control !== '') { console.log('FAIL negative-control:' + control + ' :: the driver was asked to break its own assertion'); process.exit(1) }
const check = (name, pass, detail) => { report.states.push({ name, pass: pass === true, detail }); console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail) }
const browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const state of STATES) {
    const context = await browser.newContext({ viewport: { width: state.width, height: state.height }, deviceScaleFactor: state.dpr })
    const page = await context.newPage()
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) report.consoleErrors.push(state.name + ': ' + m.text().slice(0, 200)) })
    page.on('pageerror', (e) => report.pageErrors.push(state.name + ': ' + String(e).slice(0, 200)))
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.ps-reqrow', { timeout: 30000 })
    await page.waitForTimeout(500)
    const closed = await page.evaluate(probe)
    // every requirement in turn, because the cut depends on the open requirement's longest line
    const rows = page.locator('.ps-reqrow')
    const count = await rows.count()
    let worst = { index: -1, over: -1e9, state: null }
    const perRow = []
    for (let i = 0; i < count; i += 1) {
      await rows.nth(i).click()
      await page.waitForTimeout(60)
      const measured = await page.evaluate(probe)
      perRow.push({ i, over: measured.cardOver, mainOver: measured.main.over, listOver: measured.list.over })
      if (measured.cardOver > worst.over) worst = { index: i, over: measured.cardOver, state: measured }
    }
    // screenshot the worst requirement of this state
    await rows.nth(Math.max(0, worst.index)).click()
    await page.waitForTimeout(300)
    const shot = join(OUT, state.name + '.png')
    await page.screenshot({ path: shot })
    const finalState = await page.evaluate(probe)
    report.report = report.report ?? []
    report.report.push({ state: state.name, cssViewport: await page.evaluate(() => [innerWidth, innerHeight]), dpr: state.dpr, closed, worst, finalState, perRow, shot })
    const rowsOver = perRow.filter((r) => r.over > 0 || r.mainOver > 0)
    check(state.name + ': no card crosses the main column', worst.over <= 0 && finalState.main.over === 0 && closed.main.over === 0,
      'cards over=' + worst.over + 'px at requirement #' + worst.index + '; main scroll-client=' + finalState.main.over + ' closed=' + closed.main.over + '; rows with overflow=' + rowsOver.length + '/' + perRow.length + '; css viewport=' + JSON.stringify(await page.evaluate(() => [innerWidth, innerHeight])))
    check(state.name + ': no horizontal scroll on the page', finalState.doc.scroll <= finalState.doc.client && closed.doc.scroll <= closed.doc.client, JSON.stringify(finalState.doc))
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}
writeFileSync(join(OUT, 'proof.json'), JSON.stringify(report, null, 2))
console.log('PANEL ' + panelSha + '  OUT ' + OUT)
console.log('consoleErrors ' + JSON.stringify(report.consoleErrors) + ' pageErrors ' + JSON.stringify(report.pageErrors))
const failed = report.states.filter((s) => s.pass !== true)
const summary = {
  metrics: { checks: report.states.length, pass: report.states.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['PX-AC-2'],
  results: report.states.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
  mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
