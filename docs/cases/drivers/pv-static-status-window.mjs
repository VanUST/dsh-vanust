// Is the state window still? PANEL=<client.js> OUT=<dir> node static.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join, normalize, sep } from 'node:path'

const STAND = `<!doctype html><html><head><meta charset="utf-8"><title>task close stand</title>
<style>html,body,#root{height:100%;margin:0}body{overflow:hidden}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>
window.__PROBE__ = { mode: 'ok', delayMs: 1200, log: [], reads: [], longtasks: [], written: (() => { try { return JSON.parse(sessionStorage.getItem('probe-written') || '{}') } catch (error) { return {} } })() }
window.__saveWritten = () => { try { sessionStorage.setItem('probe-written', JSON.stringify(window.__PROBE__.written)) } catch (error) {} }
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
        const bind = { 'task-mxevzwh3-asrvls': 'TASK-984', 'task-mxexg04f-xetqi4': 'TASK-989' }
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
            window.__saveWritten()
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
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(ROOT, '.tmp', 'pv-static')
const TARGET = process.env.TARGET ?? 'TASK-989'
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
mkdirSync(OUT, { recursive: true })
const sha = createHash('sha256').update(readFileSync(PANEL)).digest('hex')

const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
if (control !== '') { console.log('FAIL negative-control:' + control); process.exit(1) }
const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell-') || n.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) for (const p of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux64', 'chrome'), join(base, dir, 'chrome-linux', 'chrome')]) if (existsSync(p)) return p
  }
  return undefined
})()
const html = STAND
const inside = (p) => { const f = normalize(join(ROOT, p)); return f === normalize(ROOT) || f.startsWith(normalize(ROOT) + sep) ? f : null }
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const send = (s, t, b) => { res.writeHead(s, { 'content-type': t, 'cache-control': 'no-store' }); res.end(b) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') { const f = inside(String(url.searchParams.get('path') ?? '')); if (f === null || !existsSync(f) || !statSync(f).isFile()) return send(404, 'text/plain', 'not found'); return send(200, 'text/plain; charset=utf-8', readFileSync(f)) }
  if (url.pathname === '/list') { const f = inside(String(url.searchParams.get('dir') ?? '')); if (f === null || !existsSync(f)) return send(404, 'text/plain', 'not found'); return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(f, { withFileTypes: true }).map((e) => ({ name: e.name, type: e.isDirectory() ? 'directory' : 'file' })))) }
  return send(404, 'text/plain', 'not found')
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port + '/'

const snapshot = (targetId) => {
  const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
  const row = rows.find((el) => (el.textContent || '').includes(targetId)) ?? null
  const b = row === null ? null : row.getBoundingClientRect()
  const select = row === null ? null : row.querySelector('select')
  const notice = document.querySelector('.ps-notice')
  const loading = document.querySelector('.ps-loading')
  const toast = document.querySelector('.ps-toast')
  return {
    row: row === null ? null : { top: Math.round(b.top * 10) / 10, height: Math.round(b.height * 10) / 10, index: rows.indexOf(row), status: select === null ? null : select.value },
    tableTop: (() => { const t = document.querySelector('.ps-table.ps-tasklist'); return t === null ? null : Math.round(t.getBoundingClientRect().top * 10) / 10 })(),
    notice: notice === null ? null : (notice.textContent || '').trim().slice(0, 60),
    toast: toast === null ? null : (toast.textContent || '').trim().slice(0, 60),
    loading: loading === null ? null : (loading.textContent || '').trim().slice(0, 60),
    viewsReads: window.__PROBE__.reads.filter((r) => r.path.includes('state/views')).length,
    allReads: window.__PROBE__.reads.length,
  }
}

const playwright = (await import(new URL('file://' + join(ROOT, '.tools/node_modules/playwright-core/index.js')).href)).default
const report = { panel: PANEL, panelSha: sha, steps: [], consoleErrors: [], pageErrors: [] }
const check = (name, pass, detail) => { report.steps.push({ name, pass: pass === true, detail }); console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail) }
let browser = null
try {
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const context = await browser.newContext({ viewport: { width: 1437, height: 1084 } })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) report.consoleErrors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 200)))
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-reqrow', { timeout: 40000 })
  await page.evaluate(() => { window.__PROBE__.delayMs = 500 })
  await page.locator('.ps-navitem, .ps-nav button').filter({ hasText: 'Board' }).first().click()
  await page.waitForSelector('.ps-table.ps-tasklist tbody tr', { timeout: 30000 })
  await page.waitForTimeout(1200)
  const closed = await page.evaluate(snapshot, TARGET)
  await page.screenshot({ path: join(OUT, 'static-before.png') })
  const readsBefore = closed.viewsReads
  await page.waitForTimeout(6500)
  const idle = await page.evaluate(snapshot, TARGET)
  const idleReads = idle.viewsReads - readsBefore
  check('idle 6.5 s: no automatic read of the projections', idleReads === 0, 'views reads during the idle window: ' + idleReads + ' (counter ' + closed.viewsReads + ' to ' + idle.viewsReads + ')')
  const target = page.locator('.ps-table.ps-tasklist tbody tr').filter({ hasText: TARGET }).first()
  await target.locator('select').first().selectOption('done')
  await page.waitForTimeout(350)
  const during = await page.evaluate(snapshot, TARGET)
  await page.screenshot({ path: join(OUT, 'static-during.png') })
  await page.waitForTimeout(1600)
  const after = await page.evaluate(snapshot, TARGET)
  await page.screenshot({ path: join(OUT, 'static-after-status.png') })
  check('status changes in place: value new, top/height/index unchanged', after.row !== null && after.row.status === 'done' && after.row.top === closed.row.top && after.row.height === closed.row.height && after.row.index === closed.row.index, JSON.stringify({ closed: closed.row, after: after.row }))
  check('no read of the projections after the status change', after.viewsReads - idle.viewsReads === 0, 'views reads: ' + idle.viewsReads + ' to ' + after.viewsReads)
  check('no reloading line and no automatic notice', during.loading === null && after.loading === null && during.notice === null && after.notice === null && (during.toast === null || !/is now/.test(during.toast)) && (after.toast === null || !/is now/.test(after.toast)), JSON.stringify({ duringLoading: during.loading, afterLoading: after.loading, duringNotice: during.notice, afterNotice: after.notice, duringToast: during.toast, afterToast: after.toast }))
  check('table does not move', during.tableTop === closed.tableTop && after.tableTop === closed.tableTop, JSON.stringify({ closed: closed.tableTop, during: during.tableTop, after: after.tableTop }))
  await page.locator('button', { hasText: 'Refresh views' }).first().click()
  await page.waitForTimeout(2500)
  const refreshed = await page.evaluate(snapshot, TARGET)
  await page.screenshot({ path: join(OUT, 'static-after-refresh.png') })
  check('Refresh re-reads the projections', refreshed.viewsReads - after.viewsReads > 0, 'views reads: ' + after.viewsReads + ' to ' + refreshed.viewsReads)
  // The position after Refresh is judged against a fresh load, not against the position before
  // the refresh: a row that was already at its sorted place (TASK-989 here is already done) has
  // no reason to move. The fresh-load comparison is added after `reopened` below.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-reqrow', { timeout: 40000 })
  await page.locator('.ps-navitem, .ps-nav button').filter({ hasText: 'Board' }).first().click()
  await page.waitForSelector('.ps-table.ps-tasklist tbody tr', { timeout: 30000 })
  await page.waitForTimeout(1200)
  const reopened = await page.evaluate(snapshot, TARGET)
  await page.screenshot({ path: join(OUT, 'static-after-reopen.png') })
  check('reopening shows the row in its new place', reopened.row !== null && reopened.row.index === refreshed.row.index && reopened.row.status === 'done', JSON.stringify({ refreshed: refreshed.row, reopened: reopened.row }))
  check('after Refresh the row takes its new place', refreshed.row !== null && reopened.row !== null && refreshed.row.index === reopened.row.index && refreshed.row.top === reopened.row.top && refreshed.row.status === reopened.row.status, JSON.stringify({ refreshed: refreshed.row, reopened: reopened.row }))
  report.observations = { closed, idle, during, after, refreshed, reopened, idleReads }
  await context.close()
} catch (error) {
  report.error = String(error).slice(0, 600)
} finally {
  if (browser !== null) await browser.close()
  server.close()
}
writeFileSync(join(OUT, 'static.json'), JSON.stringify(report, null, 2))
console.log('PANEL ' + sha + '  console ' + JSON.stringify(report.consoleErrors) + ' page ' + JSON.stringify(report.pageErrors) + (report.error === undefined ? '' : ' ERROR ' + report.error))
const failed = report.steps.filter((step) => step.pass !== true)
const summary = {
  metrics: { checks: report.steps.length, pass: report.steps.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['AC-1'],
  results: report.steps.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
  mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
console.log(JSON.stringify({ failed: failed.map((step) => step.name), results: report.steps }, null, 2))
process.exit(failed.length === 0 && report.error === undefined ? 0 : 1)
