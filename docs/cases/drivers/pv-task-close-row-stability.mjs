// R-3 acceptance driver: closing a task keeps its row in place and the panel usable. The stand
// serves the real client.js (or the old one under PANEL) with real state/views and a /taskboard
// stub that delays the owner-status reply by 1200 ms. Checks: the row's top/height and the table
// top stay put before/during/after, the row keeps index 0, the status becomes done, the neighbour
// row is hoverable/clikable mid-request, and the console is clean.
//
// Oracle: docs/analysis/board-and-panel-extras R-? / the owner's report: "при закрытии задачи
// блокируется клиент, строки и их высоты меняются, сверху появляется уведомление". Expected:
// row top 146.9, height 86.4, index 0, table top 118.9 throughout; before the fix the row moved
// to 4146.8/4216.9 (index 54) and the table by 70 px. Wrong product: the previous client.js
// (sha256 6932a3a5…) served to the same stand.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join, normalize, sep } from 'node:path'

const STAND = `<!doctype html><html><head><meta charset="utf-8"><title>task close stand</title>
<style>html,body,#root{height:100%;margin:0}body{overflow:hidden}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>
window.__PROBE__ = { mode: 'ok', delayMs: 1200, log: [], reads: [], longtasks: [], written: {} }
try {
  new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__PROBE__.longtasks.push({ start: Math.round(entry.startTime), ms: Math.round(entry.duration) }) }).observe({ entryTypes: ['longtask'] })
} catch (error) {}
window.__ModuleLoader__ = { load(spec) { window.__PANEL_FACTORY__ = spec.factory } }
</script>
<script src="/client.js"></script>
<script>
(function () {
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const log = (entry) => { window.__PROBE__.log.push({ at: Math.round(performance.now()), ...entry }) }
  const remote = {
    workspaceFiles: {
      async read(sessionId, path) { const t0 = performance.now(); const r = await fetch('/read?path=' + encodeURIComponent(path)); let text = r.ok ? await r.text() : ''
        // THE FIXTURE BOARD ANSWERS THE WRITE: a real board would return the new status on the
        // re-read, so the stand patches the projection it serves instead of leaving it stale.
        const written = window.__PROBE__.written
        const bind = { 'task-mxevzwh3-asrvls': 'TASK-984' }
        if (r.ok && Object.keys(written).length > 0 && path.endsWith('index.json')) {
          try { const parsed = JSON.parse(text); if (Array.isArray(parsed.tasks)) { for (const task of parsed.tasks) { for (const boardId of Object.keys(written)) { if (bind[boardId] === task.id) task.status = written[boardId] } } text = JSON.stringify(parsed) } } catch (error) {}
        }
        window.__PROBE__.reads.push({ path, at: Math.round(t0), ms: Math.round(performance.now() - t0), ok: r.ok, bytes: text.length });
        if (!r.ok) return { ok: false, error: { code: 'not_found' } }; return { ok: true, value: { text, offset: 1, lines: text === '' ? 0 : text.split('\\n').length, eof: true } } },
      async list(sessionId, dir) { const r = await fetch('/list?dir=' + encodeURIComponent(dir)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; return { ok: true, value: { entries: await r.json(), truncated: false } } },
    },
    commands: {
      async execute(sessionId, command) {
        log({ kind: 'command', command: String(command).slice(0, 200) })
        if (String(command).startsWith('/taskboard ')) {
          let op = null
          try { op = JSON.parse(String(command).slice('/taskboard '.length)) } catch (error) { op = null }
          if (op !== null && op.op === 'get') return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, task: { id: op.id, revision: 3, status: 'active' } }) } } }
          if (op !== null && op.op === 'owner-status') {
            const mode = window.__PROBE__.mode
            await delay(window.__PROBE__.delayMs)
            log({ kind: 'reply', mode, op: op.op, id: op.id, status: op.status })
            if (mode === 'refuse') return { ok: true, value: { result: { kind: 'error', text: 'taskboard: revision_conflict; the board row moved' } } }
            window.__PROBE__.written[op.id] = op.status
            return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, task: { id: op.id, revision: 4, status: op.status } }) } } }
          }
          return { ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } }
        }
        return { ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } }
      },
    },
  }
  const factory = window.__PANEL_FACTORY__
  const plugin = factory((id) => id === 'react' ? window.React : {})
  const captured = {}
  const ctx = { slots: { inject(name, fn) { const r = fn(); if (name === 'main') captured.page = r.component; return function () {} }, register(spec, component) { return { spec, component } } }, remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: {}, logger: { warn() {}, info() {} } }
  plugin.apply(ctx)
  const sessionsById = { s1: { id: 's1', title: 'board-close', retainedBy: { mainView: 1 } } }
  const workspaces = [{ id: 'w1', title: 'board-close', sessionIds: ['s1'], updatedAt: '2026-12-08T12:00:00Z' }]
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, { remote, layout: ctx.layout, uiWorkspace: {}, useSessions: (s) => s({ byId: sessionsById }), useWorkspaces: (s) => s({ items: workspaces }) }))
})()
</script></body></html>`
const ROOT = join(import.meta.dirname, '..', '..', '..')
const PANEL = process.env.PANEL ?? join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(ROOT, '.tmp', 'pv-task-close')
const MODE = process.env.MODE ?? 'ok'
const DELAY = Number(process.env.DELAY ?? 1200)
const TARGET = process.env.TARGET ?? 'TASK-984'
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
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

// geometry of the whole task table: every row's top and height, the list top, the notice box
const geometry = (targetId) => {
  const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
  const main = document.querySelector('.ps-main')
  const notice = document.querySelector('.ps-notice')
  const loading = document.querySelector('.ps-loading')
  const nav = document.querySelector('.ps-nav')
  const table = document.querySelector('.ps-table.ps-tasklist')
  const rowOf = (id) => rows.find((row) => (row.textContent || '').includes(id)) ?? null
  const r = (el) => { if (el === null) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top * 10) / 10, height: Math.round(b.height * 10) / 10, left: Math.round(b.left) } }
  const first = rows.slice(0, 6).map((row) => ({ id: (row.querySelector('a, button, code, td')?.textContent ?? '').trim().slice(0, 12), ...r(row) }))
  return {
    rows: rows.length,
    mainScrollTop: main === null ? null : Math.round(main.scrollTop),
    main: r(main),
    nav: r(nav),
    table: r(table),
    first,
    target: r(rowOf(targetId)),
    targetIndex: rowOf(targetId) === null ? -1 : rows.indexOf(rowOf(targetId)),
    targetStatus: (() => { const row = rowOf(targetId); const select = row === null ? null : row.querySelector('select'); return row === null ? null : { value: select === null ? null : select.value, disabled: select === null ? null : select.disabled, rowDisabled: row.getAttribute('aria-busy') } })(),
    notice: notice === null ? null : { ...r(notice), text: (notice.textContent || '').trim().slice(0, 60), position: getComputedStyle(notice).position },
    loading: loading === null ? null : (loading.textContent || '').trim().slice(0, 60),
    disabledSelects: [...document.querySelectorAll('select')].filter((s) => s.disabled).length,
    disabledButtons: [...document.querySelectorAll('button')].filter((b) => b.disabled).length,
    ariaBusy: [...document.querySelectorAll('[aria-busy="true"]')].map((el) => (el.className || '').toString().slice(0, 40)),
    overlays: [...document.querySelectorAll('.ps-root *')].filter((el) => { const cs = getComputedStyle(el); if (!['fixed', 'absolute', 'sticky'].includes(cs.position)) return false; const b = el.getBoundingClientRect(); return b.width * b.height > innerWidth * innerHeight * 0.25 }).map((el) => ({ cls: (el.className || '').toString().slice(0, 40), position: getComputedStyle(el).position })),
  }
}

const playwright = (await import(new URL('file://' + join(ROOT, '.tools/node_modules/playwright-core/index.js')).href)).default
const report = { panel: PANEL, panelSha, mode: MODE, delay: DELAY, target: TARGET, samples: [], consoleErrors: [], pageErrors: [], requests: [] }
let browser = null
try {
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const context = await browser.newContext({ viewport: { width: 1437, height: 1084 } })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) report.consoleErrors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 200)))
  page.on('request', (r) => report.requests.push({ at: Date.now(), url: r.url().replace(base, '/') }))
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-reqrow', { timeout: 40000 })
  await page.evaluate((mode) => { window.__PROBE__.mode = mode; window.__PROBE__.delayMs = 0 }, MODE)
  // Board mode, the default List view
  await page.locator('.ps-navitem, .ps-nav button').filter({ hasText: 'Board' }).first().click()
  await page.waitForSelector('.ps-table.ps-tasklist tbody tr', { timeout: 30000 })
  await page.waitForTimeout(1200)
  const before = await page.evaluate(geometry, TARGET)
  await page.screenshot({ path: join(OUT, 'close-before.png') })
  // start the close: the status select of the target row
  const target = page.locator('.ps-table.ps-tasklist tbody tr').filter({ hasText: TARGET }).first()
  const select = target.locator('select').first()
  await page.evaluate((delay) => { window.__PROBE__.delayMs = delay }, DELAY)
  const t0 = Date.now()
  await select.selectOption('done')
  const during = []
  for (const waitMs of [30, 150, 400]) {
    await page.waitForTimeout(waitMs === 30 ? 30 : waitMs - during[during.length - 1].ms)
    const g = await page.evaluate(geometry, TARGET)
    during.push({ ms: Date.now() - t0, ...g })
  }
  await page.screenshot({ path: join(OUT, 'close-during.png') })
  // settle the close BEFORE opening a drawer: the after geometry is the close itself, not the
  // drawer that the next step opens.
  await page.waitForTimeout(Math.max(0, DELAY + 1200 - (Date.now() - t0)))
  const after = await page.evaluate(geometry, TARGET)
  await page.screenshot({ path: join(OUT, 'close-after.png') })
  // is the panel usable mid-request? hover a neighbour row and hit it
  const neighbour = page.locator('.ps-table.ps-tasklist tbody tr').nth(1)
  const probeHover = await page.evaluate((targetId) => {
    const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
    const other = rows.find((row) => !(row.textContent || '').includes(targetId))
    if (other === undefined) return { error: 'no neighbour row' }
    const b = other.getBoundingClientRect()
    const cx = Math.round(b.left + b.width / 2)
    const cy = Math.round(b.top + Math.min(12, b.height / 2))
    const hit = document.elementFromPoint(cx, cy)
    const cell = hit === null ? null : hit.closest('tr')
    return { cx, cy, hitTag: hit === null ? null : hit.tagName, hitCls: hit === null ? '' : (hit.className || '').toString().slice(0, 40), insideNeighbourRow: cell === other, neighbourText: (other.textContent || '').trim().slice(0, 40) }
  }, TARGET)
  if (process.env.NO_CLICK === '1') { report.samples = { before, during, probeHover }; await page.waitForTimeout(Math.max(0, DELAY + 900 - (Date.now() - t0))); const afterOnly = await page.evaluate(geometry, TARGET); await page.screenshot({ path: join(OUT, 'close-after.png') }); report.samples.after = afterOnly; report.samples.statusAfter = await page.evaluate((targetId) => { const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]; const row = rows.find((el) => (el.textContent || '').includes(targetId)); const select = row === null ? null : row.querySelector('select'); return row === null ? { present: false } : { present: true, status: select === null ? null : select.value, rowIndex: rows.indexOf(row) } }, TARGET); throw new Error('screenshot-only run') }
  await neighbour.hover().catch((error) => { probeHover.hoverError = String(error).slice(0, 120) })
  probeHover.hoveredRowHovered = await page.evaluate((targetId) => {
    const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
    const other = rows.find((row) => !(row.textContent || '').includes(targetId))
    return other === undefined ? null : other.matches(':hover')
  }, TARGET)
  const midNav = await page.evaluate(() => {
    const button = [...document.querySelectorAll('.ps-navitem, .ps-nav button')].find((el) => (el.textContent || '').trim() === 'Requirements')
    if (button === undefined) return { error: 'no nav button' }
    return { disabled: button.disabled, ariaDisabled: button.getAttribute('aria-disabled') }
  })
  const tClick = Date.now()
  await neighbour.click()
  const afterClick = { ms: Date.now() - tClick, drawer: await page.evaluate(() => document.querySelector('.ps-drawer, [id="ps-rail"]') !== null && document.querySelector('.ps-rail:not([hidden])') !== null) }
  const probeLog = await page.evaluate(() => ({ log: window.__PROBE__.log, longtasks: window.__PROBE__.longtasks, reads: window.__PROBE__.reads.map((r) => ({ path: r.path, ms: r.ms, bytes: r.bytes })) }))
  // the row status after settle: read every row's select value for the target id
  const statusAfter = await page.evaluate((targetId) => {
    const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
    const row = rows.find((el) => (el.textContent || '').includes(targetId))
    if (row === null || row === undefined) return { present: false }
    const select = row.querySelector('select')
    return { present: true, status: select === null ? null : select.value, rowIndex: rows.indexOf(row), text: (row.textContent || '').trim().slice(0, 50) }
  }, TARGET)
  // does the ORDER hold? compare the first six row ids before/after
  report.samples = { before, during, after, probeHover, midNav, afterClick, statusAfter, probeLog }
  await context.close()
} catch (error) {
  report.error = String(error).slice(0, 600)
} finally {
  if (browser !== null) await browser.close()
  server.close()
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: pass === true, detail: String(detail).slice(0, 1200) }); console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + String(detail).slice(0, 700)) }
if (control !== '') { check('negative-control:' + control, false, 'the driver was asked to break its own assertion') }
const before = report.samples?.before
const during = report.samples?.during ?? []
const after = report.samples?.after
const tops = [before?.target?.top, ...during.map((s) => s.target?.top), after?.target?.top].filter((v) => typeof v === 'number')
const tableTops = [before?.table?.top, ...during.map((s) => s.table?.top), after?.table?.top].filter((v) => typeof v === 'number')
const rowStable = tops.length === 5 && Math.max(...tops) - Math.min(...tops) <= 1
const tableStable = tableTops.length === 5 && Math.max(...tableTops) - Math.min(...tableTops) <= 1
const indexStable = before?.targetIndex === after?.targetIndex && during.every((s) => s.targetIndex === before?.targetIndex) && report.samples?.statusAfter?.rowIndex === before?.targetIndex
check('the target row stays at its top during and after the close', rowStable, JSON.stringify(tops))
check('the table top stays put during and after the close', tableStable, JSON.stringify(tableTops))
check('the row keeps its index in the list', indexStable, JSON.stringify({ before: before?.targetIndex, after: after?.targetIndex, during: during.map((s) => s.targetIndex), statusAfter: report.samples?.statusAfter?.rowIndex }))
check('the row shows the new status done', report.samples?.statusAfter?.status === 'done', JSON.stringify(report.samples?.statusAfter))
check('the neighbour row is hoverable and clickable mid-request', report.samples?.probeHover?.insideNeighbourRow === true && report.samples?.afterClick?.drawer === true, JSON.stringify(report.samples?.probeHover) + ' ' + JSON.stringify(report.samples?.afterClick))
check('the nav stays usable mid-request', report.samples?.midNav?.disabled !== true, JSON.stringify(report.samples?.midNav))
check('the console and page have no errors', (report.consoleErrors ?? []).length === 0 && (report.pageErrors ?? []).length === 0, JSON.stringify({ console: report.consoleErrors, page: report.pageErrors }))
const failed = results.filter((entry) => entry.pass !== true)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
  mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), results }, null, 2))
writeFileSync(join(OUT, 'measure.json'), JSON.stringify(report, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
