#!/usr/bin/env node
/*
PROOF: the design map opens framed and Space pans the canvas instead of the page list
Behavior: the built page editor (plugins/designmap/client.js) is mounted in a real Chromium
  with the real vendored Excalidraw frame (client.frame.js) and the real page files under
  designmap/pages. The first page and a page switch both open with every element inside the
  stage (below Excalidraw's floating toolbar and above its footer); Space + drag pans the
  canvas right after a page switch, without a click; the Fit control restores that framing
  after a zoom without reloading the scene; an empty page answers "nothing to fit".
Fails when: a page opens clipped to another window's viewport (the pre-fix shape), Space+drag
  moves nothing, Fit reloads the scene or is missing, or the console reports an error.
Negative control: CASE_NEGATIVE_CONTROL=expect-pre-fix runs the same flow against the client
  bundle from git HEAD and asserts the defect: clipped first paint, no pan, no Fit control,
  keyboard focus left on the frame body instead of Excalidraw's container.
Production path: plugins/designmap/client/page-view.jsx, client/frame.js, client/viewport.js.
*/
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'
import pixelmatch from '../../../.tools/node_modules/pixelmatch/index.js'
import { PNG } from '../../../.tools/node_modules/pngjs/lib/png.js'

const KIT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const OUT = join(KIT, '.dsh', 'red-first')
const PRE = process.env.CASE_NEGATIVE_CONTROL === 'expect-pre-fix'
const STAGE = { width: 948, height: 787 }
const checks = []
const check = (name, ok, measured) => {
  checks.push({ name, ok: ok === true, measured })
  console.log(`${ok === true ? 'ok  ' : 'FAIL'} ${name} — ${measured}`)
}

/** The client bundle this run measures: the working tree, or the previous build from HEAD. */
function clientBundle() {
  if (!PRE) return readFileSync(join(KIT, 'plugins', 'designmap', 'client.js'), 'utf8')
  mkdirSync(OUT, { recursive: true })
  const target = join(OUT, 'client-pre-fix.js')
  const text = execFileSync('git', ['show', 'HEAD:plugins/designmap/client.js'], { cwd: KIT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  writeFileSync(target, text)
  if (text.includes('__designMapApi')) {
    fail('negative control fixture already contains the fix; run it against the commit before the change (git show <commit>:plugins/designmap/client.js > .dsh/red-first/client-pre-fix.js)')
  }
  return text
}

function fail(message) {
  console.error('driver error:', message)
  console.log('CASE_SUMMARY ' + JSON.stringify({ case: 'dm-canvas-viewport', fail: 1, error: message, checks }))
  process.exit(1)
}

const client = clientBundle()
const frameBundle = readFileSync(join(KIT, 'plugins', 'designmap', 'client.frame.js'), 'utf8')
const react = readFileSync(join(KIT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.production.min.js'), 'utf8')
const reactDom = readFileSync(join(KIT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.production.min.js'), 'utf8')
const pagesDir = join(KIT, 'designmap', 'pages')
const pages = readdirSync(pagesDir).filter((name) => name.endsWith('.excalidraw')).map((name) => ({ page: name.replace(/\.excalidraw$/u, ''), nodes: 1, edges: 1 }))
const scenes = {}
for (const entry of pages) scenes[entry.page] = JSON.parse(readFileSync(join(pagesDir, entry.page + '.excalidraw'), 'utf8'))
scenes.empty = { type: 'excalidraw', version: 2, elements: [], appState: { scrollX: 0, scrollY: 0, zoom: { value: 1 } }, files: {} }
pages.push({ page: 'empty', nodes: 0, edges: 0 })

const mount = `(() => {
  const R = window.React
  const jsx = (type, props, key) => R.createElement(type, props === null ? null : Object.assign({}, props, { key }))
  const runtime = { jsx, jsxs: jsx, Fragment: R.Fragment }
  const mod = window.__entry.factory((name) => {
    if (name === 'react') return R
    if (name.startsWith('react-dom')) return window.ReactDOM
    if (name === 'react/jsx-runtime' || name === 'react/jsx-dev-runtime') return runtime
    throw new Error('unexpected external ' + name)
  })
  window.__saves = []
  window.__msgs = []
  window.addEventListener('message', (event) => {
    const data = event.data
    if (data === null || typeof data !== 'object' || data.source !== 'design-map-frame') return
    window.__msgs.push(data.type)
  })
  const host = {
    pages: async () => ({ ok: true, value: { pages: window.__pages } }),
    page: async (name) => ({ ok: true, value: { page: name, scene: window.__scenes[name] } }),
    savePage: async (name, payload) => { window.__saves.push({ name, n: payload.elements.length }); return { ok: true, value: { elements: payload.elements.length } } },
    lintPage: async () => ({ ok: true, value: { score: 100, verdict: 'clean', counts: { total: 0, high: 0, medium: 0, low: 0 }, findings: [] } }),
    tidyPage: async () => ({ ok: true, value: { notes: [] } }),
    renderPage: async () => ({ ok: true, value: {} }),
    edit: async () => ({ ok: true, value: { notes: [] } }),
  }
  window.ReactDOM.createRoot(document.getElementById('root')).render(R.createElement(mod.PageEditor, { host }))
})()`
const html = '<!doctype html><html><head><meta charset="utf-8"><style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>'
  + '<script src="/react.js"></script><script src="/react-dom.js"></script>'
  + '<script>window.__DSH_BOOT__={entries:[{id:"@cc/dsh-designmap",url:"/plugins/@cc/dsh-designmap/client.js?rev=drv"}]};window.__ModuleLoader__={load(e){window.__entry=e}};</script>'
  + '<script>window.__pages=' + JSON.stringify(pages) + ';window.__scenes=' + JSON.stringify(scenes) + ';</script>'
  + '<script src="/plugins/@cc/dsh-designmap/client.js?rev=drv"></script>'
  + '<script src="/mount.js"></script></body></html>'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: STAGE })
const consoleErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 200)) })
page.on('pageerror', (error) => consoleErrors.push('pageerror: ' + String(error).slice(0, 200)))
await page.route('http://dm.driver/**', (route) => {
  const path = new URL(route.request().url()).pathname
  if (path === '/harness.html') return route.fulfill({ body: html, contentType: 'text/html' })
  if (path === '/react.js') return route.fulfill({ body: react, contentType: 'application/javascript' })
  if (path === '/react-dom.js') return route.fulfill({ body: reactDom, contentType: 'application/javascript' })
  if (path === '/mount.js') return route.fulfill({ body: mount, contentType: 'application/javascript' })
  if (path === '/plugins/@cc/dsh-designmap/client.frame.js') return route.fulfill({ body: frameBundle, contentType: 'application/javascript' })
  if (path === '/plugins/@cc/dsh-designmap/client.js') return route.fulfill({ body: client, contentType: 'application/javascript' })
  return route.fulfill({ status: 404, body: 'not found' })
})
await page.goto('http://dm.driver/harness.html')
await page.waitForTimeout(3500)
const frame = page.frames().find((entry) => entry.url() === 'about:srcdoc')
if (frame === undefined) fail('the Excalidraw frame did not mount')

const stage = await page.locator('.dmv-stage').boundingBox()
const sceneBounds = (scene) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const element of scene.elements) {
    if (element.isDeleted === true) continue
    x0 = Math.min(x0, element.x); y0 = Math.min(y0, element.y)
    x1 = Math.max(x1, element.x + element.width); y1 = Math.max(y1, element.y + element.height)
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null
}
const onScreen = (bounds, view) => {
  const zoom = view.zoom
  const left = (bounds.x0 + view.scrollX) * zoom
  const top = (bounds.y0 + view.scrollY) * zoom
  const right = (bounds.x1 + view.scrollX) * zoom
  const bottom = (bounds.y1 + view.scrollY) * zoom
  return { left, top, right, bottom, contained: left >= 0 && top >= 0 && right <= STAGE.width && bottom <= STAGE.height }
}
/** The view the frame reports (fixed build) or the file's own viewport (pre-fix build). */
async function viewOf(name) {
  const live = await frame.evaluate(() => {
    const api = window.__designMapApi
    if (api === null || api === undefined || typeof api.getAppState !== 'function') return null
    const state = api.getAppState()
    return { scrollX: state.scrollX, scrollY: state.scrollY, zoom: state.zoom?.value ?? 1 }
  })
  if (live !== null) return live
  const saved = scenes[name].appState ?? {}
  return { scrollX: saved.scrollX ?? 0, scrollY: saved.scrollY ?? 0, zoom: saved.zoom?.value ?? 1 }
}
const switchTo = async (name) => {
  await page.locator('.dmv-select').focus()
  await page.locator('.dmv-select').selectOption(name)
  await page.waitForTimeout(2200)
}
/**
 * Press the Fit button through its own click handler.
 *
 * MEASURED: in headless Chromium the compositor sometimes routes synthetic pointer events
 * into the iframe after a wheel zoom (elementFromPoint still names the button, the parent
 * document sees no pointerdown, and a real .click() works). The button and its handler are
 * what this check measures; the canvas interactions above use real pointer events.
 */
const clickFit = () => page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((entry) => entry.textContent.trim() === 'Fit')
  if (button === undefined || button === null) throw new Error('the Fit control is missing')
  button.click()
})
const stageShot = async () => PNG.sync.read(await page.screenshot({ clip: stage }))
const movedPixels = (a, b) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 })
const pan = async (label) => {
  const before = await stageShot()
  await page.keyboard.down('Space')
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width / 2 - 140, stage.y + stage.height / 2 - 70, { steps: 8 })
  await page.mouse.up()
  await page.keyboard.up('Space')
  await page.waitForTimeout(500)
  const after = await stageShot()
  const changed = movedPixels(before, after)
  return { changed, ratio: changed / (before.width * before.height) }
}
const activeInFrame = () => frame.evaluate(() => {
  const element = document.activeElement
  return { tag: element?.tagName ?? null, className: element?.className?.toString?.().slice(0, 40) ?? null }
})

// 1. The first page opens framed (or clipped, in the pre-fix build).
const first = await page.locator('.dmv-select').inputValue()
const firstBounds = sceneBounds(scenes[first])
const firstView = await viewOf(first)
const firstScreen = onScreen(firstBounds, firstView)
if (!PRE) {
  check('the first page opens inside the stage', firstScreen.contained, JSON.stringify({ page: first, view: firstView, screen: firstScreen }))
} else {
  check('PRE-FIX: the first paint is clipped to the saved viewport', firstScreen.contained === false, JSON.stringify({ page: first, view: firstView, screen: firstScreen }))
}

// 2. A page switch re-frames, and the keyboard lands on Excalidraw's container.
await switchTo('workflow')
const switchedView = await viewOf('workflow')
const switchedScreen = onScreen(sceneBounds(scenes.workflow), switchedView)
if (!PRE) check('a page switch opens the page inside the stage', switchedScreen.contained, JSON.stringify({ view: switchedView, screen: switchedScreen }))
else check('PRE-FIX: a page switch opens the page clipped', switchedScreen.contained === false, JSON.stringify({ view: switchedView, screen: switchedScreen }))
const focusAfterSwitch = await activeInFrame()
if (PRE) {
  check('PRE-FIX: a page switch leaves the keyboard on the frame body', focusAfterSwitch.tag === 'BODY', JSON.stringify(focusAfterSwitch))
} else {
  check('a page switch puts the keyboard on Excalidraw', focusAfterSwitch.className !== null && /excalidraw/u.test(focusAfterSwitch.className), JSON.stringify(focusAfterSwitch))
}

// 3. Space + drag pans the canvas with no click.
const panAfterSwitch = await pan('after switch')
if (!PRE) check('Space + drag pans right after a page switch', panAfterSwitch.ratio > 0.01, JSON.stringify(panAfterSwitch))
else check('PRE-FIX: Space + drag does not pan the canvas', panAfterSwitch.ratio < 0.005, JSON.stringify(panAfterSwitch))
if (PRE) check('PRE-FIX: the Fit control does not exist', (await page.getByRole('button', { name: 'Fit', exact: true }).count()) === 0, 'button count 0')
else {
  // 4. Fit restores the framing after a zoom, without reloading the scene.
  const loadsBefore = (await page.evaluate(() => window.__msgs.slice())).filter((type) => type === 'loaded').length
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -400); await page.keyboard.up('Control')
  await page.waitForTimeout(500)
  const zoomed = await viewOf('workflow')
  await clickFit()
  await page.waitForTimeout(800)
  const fittedView = await viewOf('workflow')
  const fittedScreen = onScreen(sceneBounds(scenes.workflow), fittedView)
  const loadsAfter = (await page.evaluate(() => window.__msgs.slice())).filter((type) => type === 'loaded').length
  const saves = await page.evaluate(() => window.__saves.slice())
  check('Fit leaves the scene and the file untouched', loadsAfter === loadsBefore && saves.length === 0, JSON.stringify({ loadsBefore, loadsAfter, saves }))
  check('Fit restores the framed page after a zoom', fittedScreen.contained && fittedView.zoom !== zoomed.zoom, JSON.stringify({ zoomed, fitted: fittedView, screen: fittedScreen }))
  // 5. An empty page answers instead of framing nothing.
  await switchTo('empty')
  await clickFit()
  await page.waitForTimeout(400)
  const status = await page.locator('.dmv-status').textContent()
  check('Fit on an empty page says there is nothing to fit', /nothing to fit/iu.test(status ?? ''), JSON.stringify(status))
}

check('the console reports no error', consoleErrors.length === 0, JSON.stringify(consoleErrors.slice(0, 5)))
const failed = checks.filter((entry) => entry.ok !== true).length
console.log('CASE_SUMMARY ' + JSON.stringify({ case: 'dm-canvas-viewport', mode: PRE ? 'red' : 'green', checks: checks.length, fail: failed, checks }))
await browser.close()
process.exit(failed === 0 ? 0 : 1)