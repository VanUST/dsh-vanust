// A/B: the same 10 status changes on the same rows; PANEL=<client.js> OUT=<dir> node pv-status-change-ab.mjs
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
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(ROOT, '.tmp', 'pv-status-ab')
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

  const ROWS = ['TASK-989', 'TASK-984']
  const statuses = { 'TASK-989': ['done', 'review', 'done', 'review', 'done'], 'TASK-984': ['review', 'done', 'review', 'done', 'review'] }
  const changes = []
  for (let at = 0; at < 10; at += 1) {
    const id = ROWS[at % 2]
    const status = statuses[id][Math.floor(at / 2)]
    const before = await page.evaluate(snapshot, id)
    const readsBefore = before.viewsReads
    const t0 = Date.now()
    const row = page.locator('.ps-table.ps-tasklist tbody tr').filter({ hasText: id }).first()
    await row.locator('select').first().selectOption(status).catch(() => {})
    let statusMs = null
    try {
      await page.waitForFunction(({ id, status }) => {
        const rows = [...document.querySelectorAll('.ps-table.ps-tasklist tbody tr')]
        const row = rows.find((el) => (el.textContent || '').includes(id))
        const select = row === null ? null : row.querySelector('select')
        return select !== null && select.value === status
      }, { id, status }, { timeout: 2500 })
      statusMs = Date.now() - t0
    } catch { statusMs = null }
    // wait until the panel is quiet: no loading line, notice or toast, and no new state/views read
    let quietMs = null
    const q0 = Date.now()
    for (let i = 0; i < 25; i += 1) {
      await page.waitForTimeout(100)
      const s = await page.evaluate(snapshot, id)
      if (s.loading === null && s.notice === null && s.toast === null && s.viewsReads === readsBefore) { quietMs = Date.now() - q0; break }
    }
    const after = await page.evaluate(snapshot, id)
    changes.push({
      at, id, status,
      statusMs, quietMs,
      reads: after.viewsReads - readsBefore,
      topBefore: before.row?.top ?? null, topAfter: after.row?.top ?? null,
      indexBefore: before.row?.index ?? null, indexAfter: after.row?.index ?? null,
      statusAfter: after.row?.status ?? null,
      loading: after.loading, notice: after.notice, toast: after.toast,
      rowMoved: (before.row?.top ?? null) !== (after.row?.top ?? null) || (before.row?.index ?? null) !== (after.row?.index ?? null),
      interrupted: (before.row?.top ?? null) !== (after.row?.top ?? null) || (before.row?.index ?? null) !== (after.row?.index ?? null) || after.loading !== null || after.notice !== null || after.toast !== null || (after.viewsReads - readsBefore) > 0,
    })
    await page.waitForTimeout(250)
  }
  const totalMs = changes.reduce((sum, c) => sum + (c.statusMs ?? 0), 0)
  const quietTotal = changes.reduce((sum, c) => sum + (c.quietMs ?? 0), 0)
  const interruptions = changes.filter((c) => c.interrupted).length
  const rowMoves = changes.filter((c) => c.rowMoved).length
  const readsTotal = changes.reduce((sum, c) => sum + c.reads, 0)
  const reportOut = { panel: PANEL, panelSha: sha, changes, totalStatusMs: totalMs, quietTotalMs: quietTotal, averageStatusMs: Math.round(totalMs / changes.length), interruptions, rowMoves, readsTotal, consoleErrors: report.consoleErrors, pageErrors: report.pageErrors }
  console.log(JSON.stringify(reportOut, null, 2))
  writeFileSync(join(OUT, 'ab.json'), JSON.stringify(reportOut, null, 2))
  report.ab = reportOut
  await context.close()
} finally {
  if (browser !== null) await browser.close()
  server.close()
}
const ab = report.ab
const checks = []
const abCheck = (name, pass, detail) => { checks.push({ name, pass: pass === true, detail }); console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail) }
abCheck('10 status changes on the same two rows', ab !== undefined && ab.changes.length === 10, JSON.stringify({ changes: ab?.changes?.length ?? null }))
abCheck('every change reaches the selected status', ab !== undefined && ab.changes.every((c) => c.statusAfter === c.status), JSON.stringify({ failed: ab?.changes?.filter((c) => c.statusAfter !== c.status) ?? [] }))
abCheck('average status update at most 640 ms', ab !== undefined && ab.averageStatusMs <= 640, JSON.stringify({ averageStatusMs: ab?.averageStatusMs ?? null, totalStatusMs: ab?.totalStatusMs ?? null, condition: '10 changes, TASK-989/TASK-984, 500 ms service delay, 1437x1084' }))
abCheck('no state/views reread per change', ab !== undefined && ab.readsTotal === 0, JSON.stringify({ readsTotal: ab?.readsTotal ?? null }))
const failed = checks.filter((c) => c.pass !== true)
const summary = { metrics: { pass: checks.length - failed.length, fail: failed.length, averageStatusMs: ab?.averageStatusMs ?? null, totalStatusMs: ab?.totalStatusMs ?? null, changes: ab?.changes?.length ?? null }, coveredCriterionIds: ['AC-1'], artifacts: [] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
