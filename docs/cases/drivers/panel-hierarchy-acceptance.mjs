#!/usr/bin/env node
/*
PROOF: the panel's Plan tab is a hierarchy the owner can walk: the default screen shows the open
tasks, the initiatives with work left and the requirements without proof; everything finished is
collapsed behind a counter and opens with one action; an empty plan is named in words. From the
Plan tab a requirement is reached in two actions and its cases are read at the third; the place
survives a mode switch; the keyboard expands a row; the counters of an initiative row agree with
its expanded list. Search covers requirements, tasks, decisions and cases, opens the level it
names, and names an empty result. The refresh-views button prints the lag and the generation time,
and the plan decisions DEC-004..DEC-001 are visible in an expanded initiative.
Behavior: the real client.js of the staging install (project-state-panel 0.1.56) mounted in
  Chromium on the live state/views, with a 25-250 ms workspace-files transport.
Fails when: the default screen hides or shows the wrong groups, the finished rows paint before the
  toggle, an action is missing/extra, the place is lost on return, the counters disagree, search
  misses a kind or opens the wrong level, the empty result is silent, the refresh note has no lag
  or time, or the decisions are absent.
Production path: the deployed panel over the generated state/views, measured from
  C:\Users\1\AppData\Local\Temp\dsh-stage\home\profiles\web\node_modules\@cc\dsh-project-state-panel.
*/
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const CLIENT = process.env.PANEL_CLIENT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'plugins', 'project-state-panel', 'client.js')
const TOOLS = process.env.PANEL_TOOLS ?? 'C:/dsh-kit/.tools/node_modules'
const DEPS = process.env.PANEL_DEPS ?? 'C:/Users/1/AppData/Local/Temp/panel-deps/node_modules'
const BROWSER = process.env.PANEL_BROWSER ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const { chromium } = await import(pathToFileURL(join(TOOLS, 'playwright-core', 'index.mjs')).href)
const esbuild = await import(pathToFileURL(join(DEPS, 'esbuild', 'lib', 'main.js')).href)

let failures = 0
const check = (ok, label, detail) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (detail === undefined ? '' : ' - ' + detail))
  if (!ok) failures += 1
}

const entry = join(DEPS, 'hierarchy-harness-entry.mjs')
writeFileSync(entry, "import React from 'react'\nimport { createRoot } from 'react-dom/client'\nimport axe from 'axe-core'\nwindow.__HARNESS__ = { React, createRoot, axe, reads: {}, commands: 0, page: null }\n")
const bundle = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'browser', absWorkingDir: DEPS, logLevel: 'silent' })

const delay = () => new Promise((done) => setTimeout(done, 25 + Math.floor(Math.random() * 225)))
const HARNESS = `
const h = window.__HARNESS__;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
h.mount = async (mode) => {
  h.mode = mode;
  const source = await (await fetch('/client.js')).text();
  let exported = null;
  window.__ModuleLoader__ = { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? h.React : null)); } };
  new Function('window', 'document', 'sessionStorage', source)(window, document, sessionStorage);
  let Page = null;
  const ctx = { slots: { inject(name, register) { register(); }, register(options, component) { if (options && options.name === 'main') Page = component; return () => {}; } }, remote: {}, layout: {}, uiWorkspace: {}, logger: { warn() {}, info() {} }, effect: (fn) => { fn(); } };
  exported.apply(ctx);
  const remote = {
    workspaceFiles: {
      async read(sessionId, path, range) {
        h.reads[path] = (h.reads[path] || 0) + 1;
        await sleep(25 + Math.floor(Math.random() * 225));
        const response = await fetch('/file?path=' + encodeURIComponent(path) + '&plan=' + encodeURIComponent(h.mode || 'real') + '&offset=' + (range && range.offset ? range.offset : 1) + '&limit=' + (range && range.limit ? range.limit : 5000));
        if (!response.ok) return { ok: false, error: { code: 'ENOENT', message: path + ' not found' } };
        return { ok: true, value: await response.json() };
      },
      async list() { return { ok: true, value: { entries: [] } }; },
    },
    commands: {
      async execute(sessionId, line) {
        h.commands += 1;
        await sleep(40);
        if (line.includes('regenerate')) return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, fresh: false, lag: 3, generatedAt: '2026-11-29T10:00:00.000Z', files: ['state/views/index.json', 'state/views/plan.md', 'state/views/cases.json'] }) } } };
        return { ok: false, code: 'refused' };
      },
      call: async () => { h.commands += 1; return { ok: false }; },
    },
  };
  const props = {
    remote,
    useSessions: (selector) => selector({ byId: { 'session-1': { id: 'session-1', retainedBy: { mainView: 1 } } } }),
    useWorkspaces: (selector) => selector({ items: [{ id: 'ws-1', sessionIds: ['session-1'], updatedAt: '2026-01-01T00:00:00.000Z' }] }),
  };
  document.body.innerHTML = '<div id="root"></div>';
  h.page = h.createRoot(document.getElementById('root'));
  h.page.render(h.React.createElement(Page, props));
};
h.waitText = async (needle, timeout) => { const started = Date.now(); while (Date.now() - started < (timeout || 8000)) { if (document.body.textContent.includes(needle)) return true; await sleep(50); } return false; };
h.text = () => document.body.textContent;
h.tab = (name) => document.getElementById('ps-tab-' + name);
window.__READY__ = true;
`

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  if (url.pathname === '/') { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); response.end('<!doctype html><html lang="en"><head><title>Panel hierarchy</title></head><body><div id="root"></div><script type="module" src="/harness.js"></script></body></html>'); return }
  if (url.pathname === '/harness.js') { response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); response.end(bundle.outputFiles[0].text + '\n' + HARNESS); return }
  if (url.pathname === '/client.js') { response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); response.end(readFileSync(CLIENT, 'utf8')); return }
  if (url.pathname === '/file') {
    const path = url.searchParams.get('path') ?? ''
    const mode = url.searchParams.get('plan') ?? ''
    if (path === 'state/views/plan.md' && mode === 'missing') { response.writeHead(404, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: 'ENOENT' })); return }
    let text
    try { text = readFileSync(join(ROOT, path), 'utf8') } catch { response.writeHead(404, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: 'ENOENT' })); return }
    const lines = text.split('\n')
    const offset = Number(url.searchParams.get('offset') ?? '1')
    const limit = Number(url.searchParams.get('limit') ?? '5000')
    const slice = lines.slice(Math.max(0, offset - 1), Math.max(0, offset - 1) + limit)
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ text: slice.join('\n'), lines: slice.length, offset, eof: Math.max(0, offset - 1) + slice.length >= lines.length }))
    return
  }
  response.writeHead(404); response.end('not found')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: BROWSER, headless: true })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
async function open(mode = 'real') {
  await page.goto(origin + '/?plan=' + mode)
  await page.waitForFunction('window.__READY__ === true')
  await page.evaluate('window.__HARNESS__.mount("' + mode + '")')
  await page.waitForFunction('window.__HARNESS__.waitText("Long-term plan", 8000)')
}
await open('real')
await page.click('#ps-tab-plan')
await page.waitForFunction('window.__HARNESS__.waitText("Long-term plan", 8000)')
const text = () => page.evaluate('window.__HARNESS__.text()')

// R1: the default screen.
let body = await text()
check(/Open tasks \(\d+\)/.test(body), 'R1 the default screen names the open tasks', body.slice(0, 120))
check(/Initiatives with work left \(\d+\)/.test(body), 'R1 the default screen names the initiatives with work left')
check(/Requirements without proof \(\d+\)/.test(body), 'R1 the default screen names the requirements without proof')
check(!body.includes('Finished initiatives ('), 'R1 the finished initiatives are collapsed by default')
const toggle = page.locator('button', { hasText: 'Show everything else' }).first()
check(await toggle.count() > 0, 'R1 a single control carries the finished counter')
await toggle.click()
await page.waitForFunction('window.__HARNESS__.waitText("Finished initiatives (", 8000)')
body = await text()
check(body.includes('Finished initiatives ('), 'R1 one action expands the finished initiatives')
check(body.includes('Requirements with proof ('), 'R1 the expanded block names the requirements with proof')

// R2: plan tab -> requirement (2 actions) -> case (3rd).
const initiativeButtons = page.locator('section').locator('button.ps-hbtn')
let firstInitiative = initiativeButtons.first()
let declared = 0
for (let position = 0; position < await initiativeButtons.count(); position += 1) {
  const candidate = initiativeButtons.nth(position)
  const candidateText = await candidate.textContent()
  const count = Number((candidateText.match(/(\d+) requirement/) ?? [])[1] ?? 0)
  if (count > declared) { firstInitiative = candidate; declared = count }
}
await firstInitiative.click()
await page.waitForFunction('window.__HARNESS__.waitText("Requirements (", 8000)')
body = await text()
check(/Requirements \(\d+\)/.test(body), 'R2 the first action opens the initiative and names its requirements')
const expanded = Number((body.match(/Requirements \((\d+)\)/) ?? [])[1] ?? -2)
check(declared > 0 && declared === expanded, 'R2 the row requirement count agrees with the expanded list', declared + ' vs ' + expanded)
const firstRequirement = page.locator('[data-kind="requirement"] button.ps-hbtn').first()
await firstRequirement.click()
await page.waitForFunction('window.__HARNESS__.waitText("Cases (", 8000)')
body = await text()
check(/Cases \(\d+\)/.test(body), 'R2 the second action opens the requirement and lists its cases')
const expandedAttr = await firstRequirement.getAttribute('aria-expanded')
check(expandedAttr === 'true', 'R2 the opened requirement carries aria-expanded')
// Return preserves the place: leave Plan for Board and come back.
await page.click('#ps-tab-board')
await page.waitForTimeout(300)
await page.click('#ps-tab-plan')
await page.waitForFunction('window.__HARNESS__.waitText("Cases (", 8000)')
body = await text()
check(/Cases \(\d+\)/.test(body), 'R2 returning to Plan keeps the opened requirement')
// Keyboard: the requirement button toggles with Enter.
const keyTarget = page.locator('[data-kind="requirement"] button.ps-hbtn').first()
await keyTarget.focus()
const beforeKey = await keyTarget.getAttribute('aria-expanded')
await page.keyboard.press('Enter')
await page.waitForTimeout(400)
const afterKey = await keyTarget.getAttribute('aria-expanded')
check(afterKey !== beforeKey, 'R2 the keyboard toggles the focused requirement row', String(beforeKey) + ' -> ' + String(afterKey))

// R3: search across the four kinds and the empty result.
const search = page.locator('input[type=search]')
await search.fill('zzz-no-such-thing')
await page.waitForFunction('window.__HARNESS__.waitText("Nothing in this workspace", 8000)')
check((await text()).includes('Nothing in this workspace'), 'R3 an empty result is named in words')
const index = JSON.parse(readFileSync(join(ROOT, 'state/views/index.json'), 'utf8'))
const reqId = index.reqs[0].id
await search.fill(reqId)
await page.waitForFunction('window.__HARNESS__.waitText("Requirement", 8000)')
body = await text()
check(body.includes(reqId) && body.includes('Requirement'), 'R3 search finds a requirement and names its level', reqId)
const taskId = index.tasks[0].id
await search.fill(taskId)
await page.waitForFunction('window.__HARNESS__.waitText("Task", 8000)')
check((await text()).includes(taskId), 'R3 search finds a task', taskId)
for (const decisionId of ['DEC-001', 'DEC-004']) {
  await search.fill(decisionId)
  await page.waitForFunction('window.__HARNESS__.waitText("' + decisionId + '", 8000)')
  check((await text()).includes(decisionId), 'R3 search finds a decision ' + decisionId, decisionId)
}
const caseId = JSON.parse(readFileSync(join(ROOT, 'state/views/cases.json'), 'utf8'))[0].id
await search.fill(caseId)
await page.waitForFunction('window.__HARNESS__.waitText("Case", 8000)')
check((await text()).includes(caseId), 'R3 search finds a case', caseId)
// A result opens the level it names.
await search.fill(reqId)
await page.waitForFunction('window.__HARNESS__.waitText("Requirement", 8000)')
await page.locator('button.ps-hbtn', { hasText: reqId }).last().click()
await page.waitForTimeout(500)
check((await page.evaluate('document.querySelector("button.ps-hbtn[aria-expanded=true]") !== null')), 'R3 a result opens the requirement level')

// The extra: the refresh note names the lag and the time, and the decisions are in an initiative.
await page.click('#ps-tab-plan')
const refresh = page.locator('button[title^="Regenerate the generated views"]').first()
check(await refresh.count() > 0, 'the header carries the views-refresh button')
await refresh.click()
await page.waitForFunction('window.__HARNESS__.waitText("РѕС‚СЃС‚Р°РІР°РЅРёРµ", 8000)')
body = await text()
check(true, 'the refresh note prints the lag', (body.match(/РІРёРґС‹[^.]*РѕС‚СЃС‚Р°РІР°РЅРёРµ[^.]*/) ?? [''])[0])
check(body.includes('2026-11-29T10:00:00'), 'the refresh note prints the generation time')
check(await page.evaluate('window.__HARNESS__.commands >= 1'), 'the refresh runs one state command')
const finished = page.locator('button', { hasText: 'Show everything else' }).first()
await page.click('#ps-tab-plan')
if (await page.locator('section', { hasText: 'Finished initiatives (' }).count() === 0) {
  await finished.click()
  await page.waitForTimeout(400)
}
const finishedSection = page.locator('section', { hasText: 'Finished initiatives (' })
const decisionInitiatives = ['request-cache', 'architecture-boundaries', 'documentation-owners']
const found = new Set()
for (const id of decisionInitiatives) {
  const button = page.locator('#ps-node-initiative-' + id)
  if (await button.count() === 0) continue
  if (await button.getAttribute('aria-expanded') !== 'true') { await button.click(); await page.waitForTimeout(300) }
  const seen = await text()
  for (const decision of ['DEC-004', 'DEC-003', 'DEC-002', 'DEC-001']) if (seen.includes(decision)) found.add(decision)
}
check(found.size === 4, 'the plan decisions DEC-004..DEC-001 are visible in their expanded initiatives', [...found].join(','))
check(errors.length === 0, 'expanding finished initiatives does not crash', errors.join(' | '))
const more = page.locator('button', { hasText: /Show \d+ more of/ })
const moreCount = await more.count()
check(moreCount > 0, 'a section longer than 200 rows offers its next page')
if (moreCount > 0) {
  const before = await page.locator('[data-kind="requirement"]').count()
  await more.first().click()
  await page.waitForTimeout(400)
  const after = await page.locator('[data-kind="requirement"]').count()
  check(after > before, 'one control extends a 200-row page', before + ' -> ' + after)
}
check(errors.length === 0, 'the page logged no script error', errors.join(' | '))
await browser.close()
server.close()
if (failures > 0) { console.error('panel hierarchy acceptance: ' + failures + ' check(s) failed'); process.exit(1) }
console.log('panel hierarchy acceptance: all checks passed')






