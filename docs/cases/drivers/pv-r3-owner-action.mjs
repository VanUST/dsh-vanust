// ONE acceptance run of R-3 as one owner action on ONE fixed build. The same browser pass edits
// text, weight and criteria of R-3 once (PX-AC-1), measures the editor and the list at 1499x1126
// and 1280x1126 (PX-AC-2), and checks the English shell, the record's own language and the
// verbatim identifiers (PX-AC-3). The save is then read from a NEW browser context and from the
// record file. One run, one verdict: the 13/13 save case, the 23/23 layout case and the 10/10
// plan case are three separate cases and are never summed into this verdict.
//
// Oracle: docs/analysis/panel-owner-view.json R-3 (REQ-357), criteria PX-AC-1, PX-AC-2, PX-AC-3;
// docs/ARCHITECTURE.md CT-REQUIREMENT (the Analysis Record owns the requirement; the panel sends
// one /analysis upsert and reads docs/analysis/*.json). Build: plugins/project-state-panel/client.js
// and the plugin directory are hashed before and after the run; a changed build voids the verdict.
//
// STAND: an isolated HTTP instance on its own ephemeral port. It copies docs/analysis/
// panel-owner-view.json and state/ into a temporary tree, serves the REAL client.js and REAL
// React/ReactDOM bytes, and runs the REAL /analysis command handler and store with the temporary
// tree as the session cwd. The page mounts the real ProjectStatePage through its slot. No product
// file, projection or owner record is written.
//
// ARTIFACTS: px-ac-2-1499x1126.png, px-ac-2-1280x1126.png, px-ac-3-plan.png, px-ac-1-new-context.png.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, normalize, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const OUT = process.env.CASE_ARTIFACTS !== undefined && process.env.CASE_ARTIFACTS !== ''
  ? process.env.CASE_ARTIFACTS
  : join(ROOT, '.tmp', 'pv-r3-owner-action')
const PANEL = join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const PANEL_DIR = join(ROOT, 'plugins', 'project-state-panel')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const INITIATIVE = 'panel-owner-view'
const REQUIREMENT = 'R-3'
const NEW_TEXT = 'R-3 проверено одним действием владельца: новый текст, вес и критерии сохранены вместе.'
const NEW_CRITERION = 'PX-AC-1: три поля меняются одним проходом и одним сохранением.'
const NEW_TIER = 'normal'
const results = []
const notes = []
const check = (name, passed, detail = '') => {
  results.push({ name, passed: passed === true, detail: String(detail).slice(0, 800) })
  console.log(`${passed === true ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' :: ' + String(detail).slice(0, 400)}`)
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const hashTree = (dir) => {
  const rows = []
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
      const full = join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile()) rows.push(`${relative(dir, full)}:${sha256(readFileSync(full))}`)
    }
  }
  walk(dir)
  return sha256(rows.join('\n'))
}
const buildBefore = { clientSha: sha256(readFileSync(PANEL)), surfaceSha: hashTree(PANEL_DIR) }
const summarize = (extra = {}) => {
  const failed = results.filter((entry) => entry.passed !== true)
  const summary = {
    metrics: {
      checks: results.length,
      pass: results.length - failed.length,
      fail: failed.length,
      saveCommands: extra.saveCommands ?? 0,
      crossSessionValues: extra.crossSessionValues ?? 0,
      fileValues: extra.fileValues ?? 0,
      pageErrors: extra.pageErrors ?? 0,
    },
    build: { ...buildBefore, ...(extra.buildAfter ?? {}) },
    coveredCriterionIds: ['PX-AC-1', 'PX-AC-2', 'PX-AC-3'],
    notes: notes.join(' | '),
    artifacts: ['px-ac-2-1499x1126.png', 'px-ac-2-1280x1126.png', 'px-ac-3-plan.png', 'px-ac-1-new-context.png'],
    results: results.map(({ name, passed, detail }) => ({ name, pass: passed, detail })),
  }
  console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), build: summary.build, results }, null, 2))
  if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
    mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
  }
  return failed.length === 0 ? 0 : 1
}
mkdirSync(OUT, { recursive: true })

if (control !== '') {
  check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
  process.exit(summarize())
}

// ---------- the temporary instance: one real record and the projections ----------
const TEMP = mkdtempSync(join(tmpdir(), 'pv-r3-owner-action-'))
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
const html = `<!doctype html><html><head><meta charset="utf-8"><title>R-3 owner action stand</title>
<style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__R3_FACTORY__ = spec.factory } }</script>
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
  const factory = window.__R3_FACTORY__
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

// ---------- the measurement of PX-AC-2 (same algorithm as the layout case) ----------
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
    if (reachable !== true) { covered += 1; detail.push(name + ' covered by ' + String(hit === null ? 'nothing' : (hit.className ?? hit.tagName))) }
    if (inside !== true || r.right > innerWidth + 1 || r.width < 24) { clipped += 1; detail.push(name + ' clipped at ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)) }
  }
  editor.scrollTop = 0
  const listRect = list === null ? null : list.getBoundingClientRect()
  const selectedRect = selected === null ? null : selected.getBoundingClientRect()
  return {
    fields: fields.length, covered, clipped, overlap, detail,
    listVisible: listRect !== null && listRect.width > 0 && listRect.height > 0,
    selectedVisible: selectedRect !== null && selectedRect.top >= 0 && selectedRect.bottom <= innerHeight,
  }
}

// ---------- browser: one pass, one save, one verdict ----------
const playwright = (await import(new URL('../../../.tools/node_modules/playwright-core/index.js', import.meta.url).href)).default
const pageErrors = []
let browser = null
let saveCommands = 0
let crossSessionValues = 0
let fileValues = 0
const openPanel = async (viewport) => {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()) })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-root', { timeout: 20000 })
  await page.waitForSelector('.ps-reqrow', { timeout: 20000 })
  return { context, page }
}
const openRequirement = async (page, rowText = /правит требование и работает с планом/) => {
  await page.locator('.ps-reqrow', { hasText: rowText }).first().click()
  await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
}
const clickSave = async (page) => {
  await page.getByRole('button', { name: /^(Save|Сохранить)$/ }).click()
  await page.waitForTimeout(250)
  const confirm = page.getByRole('button', { name: /Save and reset the proof|Сохранить и сбросить доказательство/ })
  if ((await confirm.count()) > 0) await confirm.click()
  await page.waitForFunction(() => document.querySelector('.ps-reqeditor') === null, null, { timeout: 20000 })
}
const shell = (values) => String(values ?? '')
try {
  if (CHROME === undefined) throw new Error('no Chromium binary found')
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

  const first = await openPanel({ width: 1499, height: 1126 })
  const page = first.page
  await openRequirement(page)
  const baselineText = await page.locator('.ps-reqeditor textarea.ps-autogrow').inputValue()
  check('readiness: the panel opens R-3 and its editor',
    baselineText === baselineRow.text && (await page.locator('.ps-reqeditor').count()) === 1,
    JSON.stringify(baselineText).slice(0, 300))

  // PX-AC-2 at 1499x1126 and 1280x1126, on the SAME open editor, before the single save.
  const m1499 = await page.evaluate(measureEditor)
  await page.screenshot({ path: join(OUT, 'px-ac-2-1499x1126.png') })
  check('PX-AC-2 1499x1126: fields visible, list not overlapped',
    m1499.error === undefined && m1499.fields >= 4 && m1499.covered === 0 && m1499.clipped === 0 && m1499.overlap === 0 && m1499.listVisible === true && m1499.selectedVisible === true,
    `fields ${m1499.fields}, covered ${m1499.covered}, clipped ${m1499.clipped}, overlap ${m1499.overlap}, list ${m1499.listVisible}, selected ${m1499.selectedVisible}${m1499.detail?.length ? '; ' + m1499.detail.join('; ') : ''}`)
  await page.setViewportSize({ width: 1280, height: 1126 })
  await page.waitForTimeout(300)
  const m1280 = await page.evaluate(measureEditor)
  await page.screenshot({ path: join(OUT, 'px-ac-2-1280x1126.png') })
  check('PX-AC-2 1280x1126: fields visible, list not overlapped',
    m1280.error === undefined && m1280.fields >= 4 && m1280.covered === 0 && m1280.clipped === 0 && m1280.overlap === 0 && m1280.listVisible === true && m1280.selectedVisible === true,
    `fields ${m1280.fields}, covered ${m1280.covered}, clipped ${m1280.clipped}, overlap ${m1280.overlap}, list ${m1280.listVisible}, selected ${m1280.selectedVisible}${m1280.detail?.length ? '; ' + m1280.detail.join('; ') : ''}`)
  await page.setViewportSize({ width: 1499, height: 1126 })
  await page.waitForTimeout(300)

  // PX-AC-3 before the save: the SHELL elements are English; record text is judged separately.
  const reqbar = shell(await page.locator('.ps-reqbar').innerText())
  const tabs = (await page.locator('[role="tab"]').allInnerTexts()).join(' | ')
  const editorLabels = (await page.locator('.ps-reqeditor label > span').allInnerTexts()).join(' | ')
  const criteriaHeading = await page.locator('.ps-reqeditor h3').first().innerText()
  const editorButtons = (await page.locator('.ps-reqeditor button').allInnerTexts()).join(' | ')
  // CSS uppercases some shell labels; the words are judged case-insensitively.
  const englishShell = /search/i.test(reqbar) && /status/i.test(reqbar) && /weight/i.test(reqbar) && /only debt/i.test(reqbar) && /order/i.test(reqbar) &&
    /requirements/i.test(tabs) && /\bplan\b/i.test(tabs) && /requirement text/i.test(editorLabels) && /weight/i.test(editorLabels) &&
    /criteria/i.test(criteriaHeading) && /save/i.test(editorButtons)
  const russianShell = /поиск|статус|вес|только долг|требования|план|критерии|сохранить/i.test([reqbar, tabs, editorLabels, criteriaHeading, editorButtons].join(' | '))
  check('PX-AC-3 Requirements shell is English',
    englishShell && !russianShell,
    `bar ${JSON.stringify(reqbar)}; tabs ${JSON.stringify(tabs)}; labels ${JSON.stringify(editorLabels)}; criteria ${JSON.stringify(criteriaHeading)}; buttons ${JSON.stringify(editorButtons)}`)

  // THE ONE OWNER ACTION: text + weight + criteria, one pass, one save.
  // Field locators are structural, not language-bound: the run must save on an English and on a
  // Russian shell alike, so only the PX-AC-3 checks judge the words.
  const editor = page.locator('.ps-reqeditor')
  await editor.locator('textarea.ps-autogrow').first().fill(NEW_TEXT)
  await editor.locator('select').first().selectOption(NEW_TIER)
  await editor.locator('.ps-criteria-edit input[type="text"]').first().fill(NEW_CRITERION)
  const beforeCommands = analysisCommands.length
  await clickSave(page)
  saveCommands = analysisCommands.length - beforeCommands
  check('PX-AC-1: one save is one /analysis upsert', saveCommands === 1, `${saveCommands} command(s)`)
  let savedPatch = null
  if (saveCommands === 1) {
    try { savedPatch = JSON.parse(analysisCommands[analysisCommands.length - 1].slice('/analysis '.length)) } catch { savedPatch = null }
  }
  const patchedRow = savedPatch?.patch?.requirements?.find((row) => row.id === REQUIREMENT)
  check('PX-AC-1: the one upsert carries text, weight and criteria',
    savedPatch?.op === 'upsert' && savedPatch?.initiative === INITIATIVE && patchedRow?.text === NEW_TEXT && patchedRow?.tier === NEW_TIER && Array.isArray(patchedRow?.criteria) && patchedRow.criteria[0]?.text === NEW_CRITERION,
    JSON.stringify({ op: savedPatch?.op, initiative: savedPatch?.initiative, text: patchedRow?.text, tier: patchedRow?.tier, criterion: patchedRow?.criteria?.[0] }))

  // PX-AC-1: a NEW browser context reads the same three values.
  const second = await openPanel({ width: 1499, height: 1126 })
  await openRequirement(second.page, /R-3 проверено одним действием владельца/)
  const readBack = await second.page.evaluate(() => {
    const editor = document.querySelector('.ps-reqeditor')
    return {
      text: editor?.querySelector('textarea.ps-autogrow')?.value ?? '',
      tier: editor?.querySelector('select')?.value ?? '',
      criteria: [...(editor?.querySelectorAll('.ps-criteria-edit input[type="text"]') ?? [])].map((input) => input.value),
      criterionIds: [...(editor?.querySelectorAll('.ps-criteria-edit .ps-critid, .ps-criteria-edit code') ?? [])].map((node) => node.textContent ?? ''),
      cardText: editor?.innerText ?? '',
    }
  })
  crossSessionValues = [readBack.text === NEW_TEXT, readBack.tier === NEW_TIER, readBack.criteria[0] === NEW_CRITERION].filter(Boolean).length
  check('PX-AC-1: a new context reads text, weight and criterion', crossSessionValues === 3,
    JSON.stringify({ text: readBack.text, tier: readBack.tier, criterion: readBack.criteria[0] }).slice(0, 400))
  await second.page.screenshot({ path: join(OUT, 'px-ac-1-new-context.png') })

  // PX-AC-3 after the save: English shell on the card, record language, verbatim identifiers.
  const cardText = shell(readBack.cardText)
  check('PX-AC-3 the saved card keeps the record language and verbatim ids',
    readBack.text === NEW_TEXT && /R-3/.test(cardText) && /PX-AC-2/.test(cardText) && /PX-AC-3/.test(cardText) && !/PX-AC-1/.test(cardText) && /(PX-AC-\d+)/.test(cardText),
    cardText.slice(0, 500))
  const newCriterionIds = [...cardText.matchAll(/(PX-AC-\d+)/g)].map((match) => match[1])
  notes.push(`criterion ids after the save: ${[...new Set(newCriterionIds)].join(', ')} (edited criterion takes a new id; unchanged PX-AC-2/PX-AC-3 stay)`)

  // PX-AC-3: the Plan screen is English while its record titles stay Russian.
  await second.page.getByRole('tab', { name: /^(Plan|План)$/ }).click()
  await second.page.waitForSelector('.ps-plan', { timeout: 10000 })
  const planText = shell(await second.page.locator('.ps-plan').innerText())
  await second.page.screenshot({ path: join(OUT, 'px-ac-3-plan.png') })
  check('PX-AC-3 Plan shell is English and record titles stay Russian',
    /Work plan/.test(planText) && /Proven/.test(planText) && /All initiatives/.test(planText) && !/План работ/.test(planText) && !/Подтверждено/.test(planText) && /[\u0400-\u04FF]{4,}/.test(planText),
    planText.slice(0, 500))
  await second.context.close()

  // PX-AC-1: the copied record moves one revision and carries all three values.
  const fileRecord = JSON.parse(readFileSync(RECORD_COPY, 'utf8'))
  const fileRow = fileRecord.requirements.find((row) => row.id === REQUIREMENT)
  fileValues = [fileRow?.text === NEW_TEXT, fileRow?.tier === NEW_TIER, Array.isArray(fileRow?.criteria) && fileRow.criteria[0]?.text === NEW_CRITERION].filter(Boolean).length
  check('PX-AC-1: the record file carries all three values on rev+1',
    fileValues === 3 && fileRecord.rev === baseline.rev + 1,
    `values ${fileValues}, rev ${fileRecord.rev}, expected ${baseline.rev + 1}`)

  // THE BUILD MUST NOT MOVE UNDER THE RUN.
  const buildAfter = { clientSha: sha256(readFileSync(PANEL)), surfaceSha: hashTree(PANEL_DIR) }
  check('one fixed build for the whole run',
    buildAfter.clientSha === buildBefore.clientSha && buildAfter.surfaceSha === buildBefore.surfaceSha,
    `client ${buildBefore.clientSha.slice(0, 16)} -> ${buildAfter.clientSha.slice(0, 16)}, surface ${buildBefore.surfaceSha.slice(0, 12)} -> ${buildAfter.surfaceSha.slice(0, 12)}`)
  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (error) {
  check('driver completed', false, error?.message ?? String(error))
} finally {
  try { if (browser !== null) await browser.close(); server.close(); rmSync(TEMP, { recursive: true, force: true }) } catch { /* best effort */ }
}
process.exit(summarize({ saveCommands, crossSessionValues, fileValues, pageErrors: pageErrors.length }))
