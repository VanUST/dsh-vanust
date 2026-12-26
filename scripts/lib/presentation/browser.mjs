import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chartSvg } from '../../../plugins/presentation/charts.mjs'
import { KIT, OUT, CSS, PRE_FIX_GUTTER, CONTROL, check, DECK, BOARD } from './context.mjs'

/** Loads playwright-core from the kit's pinned .tools, and a browser to drive. */
async function browser() {
  const require = createRequire(join(KIT, '.tools', 'index.js'))
  const { chromium } = require('playwright-core')
  try {
    return await chromium.launch()
  } catch (error) {
    // A machine whose Playwright cache lacks the pinned build still has Chrome.
    return await chromium.launch({ channel: 'chrome' })
  }
}

/** Reads the visible deck state: the current slide number and the fragment count. */
const DECK_STATE = `(() => {
  const slides = Array.from(document.querySelectorAll('.slide'))
  const current = slides.findIndex((slide) => slide.classList.contains('is-current'))
  return {
    slides: slides.length,
    current,
    hash: location.hash,
    revealed: document.querySelectorAll('[data-frag].is-here').length,
    fragments: document.querySelectorAll('[data-frag]').length,
    overviewOpen: document.body.classList.contains('is-overview'),
    overviewItems: document.querySelectorAll('.deck-overview__item').length,
    notesOpen: document.body.classList.contains('is-notes'),
    notesText: (document.querySelector('.deck-notes') || {}).textContent || '',
    animated: document.querySelectorAll('[data-anim]').length,
  }
})()`

/** Drives the rendered deck in Chromium and screenshots every slide. */
async function proveInBrowser(files) {
  if (files.deck === undefined) return
  const instance = await browser()
  const context = await instance.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon/.test(message.text())) errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(String(error.message)))

  await page.goto(pathToFileURL(files.deck).href)
  await page.waitForSelector('.slide.is-current')
  await page.waitForTimeout(450)
  let state = await page.evaluate(DECK_STATE)
  check('browser: the deck opens on the first slide', state.current === 0 && state.slides === DECK.slides.length, `${state.current + 1}/${state.slides}`)
  check('browser: the entrance animation is wired', state.animated > 10, `${state.animated} animated elements`)

  // A screenshot of a fragment slide must show the slide as fully revealed: the
  // frame is the deliverable, so the artifact reveals every fragment first.
  const shots = []
  for (let index = 0; index < state.slides; index += 1) {
    await page.evaluate((n) => { window.location.hash = `#${n + 1}` }, index)
    await page.waitForTimeout(420)
    const fragments = await page.evaluate(() => document.querySelectorAll('.slide.is-current [data-frag]').length)
    for (let step = 0; step < fragments; step += 1) {
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(180)
    }
    const shot = join(OUT, `deck-${String(index + 1).padStart(2, '0')}.png`)
    await page.screenshot({ path: shot })
    shots.push(shot)
  }
  check('browser: every slide renders a screenshot', shots.length === state.slides, `${shots.length} PNG`)

  await page.evaluate(() => { window.location.hash = '#1' })
  await page.waitForTimeout(200)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(260)
  state = await page.evaluate(DECK_STATE)
  check('browser: the right arrow changes the slide', state.current === 1, `slide ${state.current + 1}, hash ${state.hash}`)
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(260)
  state = await page.evaluate(DECK_STATE)
  check('browser: the left arrow goes back', state.current === 0)

  // Fragments: the steps slide reveals one step per advance, and only then moves on.
  await page.evaluate(() => { window.location.hash = '#5' })
  await page.waitForTimeout(300)
  const before = await page.evaluate(DECK_STATE)
  check('browser: the steps slide starts with every fragment hidden', before.revealed === 0 && before.fragments >= 3, `${before.revealed}/${before.fragments}`)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(240)
  const first = await page.evaluate(DECK_STATE)
  check('browser: the first advance reveals one fragment and stays on the slide', first.revealed === 1 && first.current === 4, `revealed ${first.revealed}, slide ${first.current + 1}`)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(240)
  const second = await page.evaluate(DECK_STATE)
  check('browser: the next advance reveals the next fragment', second.revealed === 2 && second.current === 4)

  await page.keyboard.press('o')
  await page.waitForTimeout(200)
  state = await page.evaluate(DECK_STATE)
  check('browser: O opens the overview with one item per slide', state.overviewOpen && state.overviewItems === state.slides, `${state.overviewItems} items`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)

  await page.keyboard.press('n')
  await page.waitForTimeout(150)
  state = await page.evaluate(DECK_STATE)
  check('browser: N opens the speaker notes', state.notesOpen && state.notesText.includes('Заметки'))
  await page.keyboard.press('Escape')

  await page.emulateMedia({ media: 'print' })
  await page.waitForTimeout(150)
  const printed = await page.evaluate(() => Array.from(document.querySelectorAll('.slide')).map((slide) => {
    const style = getComputedStyle(slide)
    return { visible: style.visibility, opacity: style.opacity, offsetTop: slide.offsetTop }
  }))
  check('browser: print keeps every slide visible', printed.every((row) => row.visible === 'visible' && Number(row.opacity) === 1), `${printed.length} slides`)
  const distinct = new Set(printed.map((row) => row.offsetTop))
  check('browser: print stacks the slides instead of overlapping', distinct.size === printed.length, `${distinct.size} distinct offsets`)
  await page.emulateMedia({ media: 'screen' })

  check('browser: no console error on the deck', errors.length === 0, errors.slice(0, 3).join(' | '))
  await page.close()

  // The cache-rack mechanism: inside one SVG, each group reveals on its own
  // advance and keeps its own coordinates. A CSS transform on the fragment would
  // collapse every group onto the origin, which is exactly what this catches.
  // The timed scene: the schedule is on the compositor clock, so states are sampled
  // by SEEKING the animations instead of sleeping — the check cannot be flaky.
  if (files.motion !== undefined) {
    const motionPage = await context.newPage()
    const motionErrors = []
    motionPage.on('pageerror', (error) => motionErrors.push(String(error.message)))
    await motionPage.goto(pathToFileURL(files.motion).href)
    await motionPage.waitForSelector('.slide.is-current')
    await motionPage.evaluate(() => { window.location.hash = '#2' })
    await motionPage.waitForTimeout(260)
    const sceneState = () => motionPage.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.motion'))
      const at = (id) => Number(getComputedStyle(document.querySelector(`[data-id="${id}"]`)).opacity)
      return {
        count: anims.length,
        running: anims.filter((a) => a.playState === 'running').length,
        paused: anims.filter((a) => a.playState === 'paused').length,
        finished: anims.filter((a) => a.playState === 'finished').length,
        prompt: at('prompt'), kv: at('kv'), out: at('out'),
        controls: document.querySelector('.motion__controls') !== null,
      }
    })
    const seek = (target, ms) => motionPage.evaluate(({ id, time }) => {
      for (const anim of document.getAnimations()) {
        const el = anim.effect && anim.effect.target
        if (el && el.getAttribute && el.getAttribute('data-id') === id) anim.currentTime = time
      }
    }, { id: target, time: ms })

    let scene = await sceneState()
    check('browser: the timed scene starts on entry', scene.count >= 4 && scene.running > 0, `${scene.count} animations, ${scene.running} running`)
    await seek('prompt', 400)
    await motionPage.waitForTimeout(60)
    const mid = await sceneState()
    await seek('prompt', 900)
    await motionPage.waitForTimeout(60)
    const done = await sceneState()
    check('browser: a track is in flight at its middle', mid.prompt > 0.25 && mid.prompt < 1, `prompt ${mid.prompt}`)
    check('browser: a track holds its target after its end', done.prompt === 1, `prompt ${done.prompt}`)
    check('browser: a later track waits for its delay', done.kv < 0.05 && done.out < 0.5, `kv ${done.kv}, out ${done.out}`)
    await seek('kv', 1300)
    await motionPage.waitForTimeout(60)
    const kvMid = await sceneState()
    check('browser: the second track starts at its own time', kvMid.kv > 0 && kvMid.kv < 0.9, `kv ${kvMid.kv}`)

    await motionPage.keyboard.press('p')
    await motionPage.waitForTimeout(120)
    const paused = await sceneState()
    check('browser: P pauses the scene', paused.paused > 0 && paused.running === 0, `${paused.paused} paused, ${paused.running} running`)
    await motionPage.keyboard.press('p')
    await motionPage.waitForTimeout(120)
    const resumed = await sceneState()
    check('browser: P resumes the scene', resumed.running > 0, `${resumed.running} running`)
    await motionPage.keyboard.press('r')
    await motionPage.waitForTimeout(160)
    const replayed = await motionPage.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.motion'))
      return Math.min(...anims.map((a) => Number(a.currentTime) || 0))
    })
    check('browser: R replays the scene from the start', replayed < 300, `earliest currentTime ${Math.round(replayed)}ms`)
    await motionPage.emulateMedia({ media: 'print' })
    const printed = await motionPage.evaluate(() => {
      const controls = document.querySelector('.motion__controls')
      return { display: controls === null ? 'none' : getComputedStyle(controls).display, captions: document.querySelectorAll('.motion__caption').length }
    })
    check('browser: print hides the scene controls', printed.display === 'none', printed.display)
    await motionPage.emulateMedia({ media: 'screen' })
    check('browser: no page error on the timed scene', motionErrors.length === 0, motionErrors.slice(0, 2).join(' | '))
    await motionPage.close()

    // Reduced motion: the scene lands on its final state instead of playing.
    const calm = await context.newPage()
    await calm.emulateMedia({ reducedMotion: 'reduce' })
    await calm.goto(pathToFileURL(files.motion).href)
    await calm.waitForSelector('.slide.is-current')
    await calm.evaluate(() => { window.location.hash = '#2' })
    await calm.waitForTimeout(260)
    const calmState = await calm.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.motion'))
      return {
        running: anims.filter((a) => a.playState === 'running').length,
        prompt: Number(getComputedStyle(document.querySelector('[data-id="prompt"]')).opacity),
        kv: Number(getComputedStyle(document.querySelector('[data-id="kv"]')).opacity),
      }
    })
    check('browser: reduced motion lands on the final state', calmState.running === 0 && calmState.prompt === 1 && calmState.kv >= 0.85, `${calmState.running} running, prompt ${calmState.prompt}, kv ${calmState.kv}`)
    await calm.close()
  }

  if (files.svgFragments !== undefined) {
    const svgPage = await context.newPage()
    const svgErrors = []
    svgPage.on('pageerror', (error) => svgErrors.push(String(error.message)))
    await svgPage.goto(pathToFileURL(files.svgFragments).href)
    await svgPage.waitForSelector('.slide.is-current')
    await svgPage.evaluate(() => { window.location.hash = '#2' })
    await svgPage.waitForTimeout(320)
    const cellsAt = () => svgPage.evaluate(() => Array.from(document.querySelectorAll('.slide.is-current [data-frag]')).map((group) => ({
      x: Math.round(group.getBoundingClientRect().x),
      here: group.classList.contains('is-here'),
      opacity: Number(getComputedStyle(group).opacity),
    })))
    const before = await cellsAt()
    await svgPage.keyboard.press('ArrowRight')
    await svgPage.waitForTimeout(380)
    const after = await cellsAt()
    check('browser: an SVG fragment reveals one group at a time', before.every((cell) => cell.here === false) && after.filter((cell) => cell.here).length === 1, `${after.filter((cell) => cell.here).length} of ${after.length} revealed`)
    check('browser: an SVG fragment keeps its own coordinates', new Set(after.map((cell) => cell.x)).size === after.length, after.map((cell) => cell.x).join(', '))
    // The transition ends at 1; a mid-flight read is not a defect, so the check
    // asserts "visibly revealed" (≥ .9) against the hidden groups (≤ .5).
    const shown = after.filter((cell) => cell.here)
    const hidden = after.filter((cell) => !cell.here)
    check('browser: the revealed SVG group is visible and the rest stays dim', shown.every((cell) => cell.opacity >= 0.9) && hidden.every((cell) => cell.opacity <= 0.5), `shown ${shown.map((cell) => cell.opacity).join(',')} · hidden ${hidden.map((cell) => cell.opacity).join(',')}`)
    check('browser: no page error on the SVG-fragment deck', svgErrors.length === 0, svgErrors.slice(0, 2).join(' | '))
    await svgPage.close()
  }

  // The real reader path: the Sidebar document preview mounts the bytes in a
  // sandboxed iframe, so the deck must work with an opaque origin and no network.
  const sandbox = await context.newPage()
  const sandboxErrors = []
  sandbox.on('console', (message) => { if (message.type() === 'error') sandboxErrors.push(message.text()) })
  sandbox.on('pageerror', (error) => sandboxErrors.push(String(error.message)))
  const html = readFileSync(files.deck, 'utf8')
  await sandbox.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="preview" sandbox="allow-scripts" style="border:0;width:1600px;height:900px" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe></body>`)
  await sandbox.waitForTimeout(500)
  const frame = sandbox.frames().find((candidate) => candidate !== sandbox.mainFrame())
  check('sandbox: the preview frame mounts', frame !== undefined)
  if (frame !== undefined) {
    const inside = await frame.evaluate(() => ({
      slides: document.querySelectorAll('.slide').length,
      current: document.querySelectorAll('.slide.is-current').length,
      scripts: document.querySelectorAll('script').length,
      origin: (() => { try { return window.localStorage.length } catch (error) { return 'opaque' } })(),
    }))
    check('sandbox: the deck renders inside an opaque-origin frame', inside.slides === DECK.slides.length && inside.current === 1, `${inside.slides} slides, ${inside.current} current`)
    check('sandbox: the opaque origin has no storage, and the deck does not need it', inside.origin === 'opaque' || inside.origin === 0, String(inside.origin))
    const current = () => frame.evaluate(() => Array.from(document.querySelectorAll('.slide')).findIndex((slide) => slide.classList.contains('is-current')))
    await frame.locator('.slide.is-current').click({ position: { x: 600, y: 200 } })
    await sandbox.waitForTimeout(260)
    const afterClick = await current()
    check('sandbox: a click on the slide advances it', afterClick === 1, `slide ${afterClick + 1}`)
    await sandbox.keyboard.press('ArrowRight')
    await sandbox.waitForTimeout(260)
    const afterKey = await current()
    check('sandbox: the keyboard works after the click that focuses the frame', afterKey === 2, `slide ${afterKey + 1}`)
  }
  check('sandbox: no console error inside the frame', sandboxErrors.length === 0, sandboxErrors.slice(0, 2).join(' | '))
  await sandbox.close()

  if (files.board !== undefined) {
    const boardPage = await context.newPage()
    const boardErrors = []
    boardPage.on('console', (message) => { if (message.type() === 'error' && !/favicon/.test(message.text())) boardErrors.push(message.text()) })
    boardPage.on('pageerror', (error) => boardErrors.push(String(error.message)))
    await boardPage.goto(pathToFileURL(files.board).href)
    await boardPage.waitForSelector('.board')
    await boardPage.waitForTimeout(900)
    const boardState = await boardPage.evaluate(() => ({
      live: document.querySelector('.board').classList.contains('is-live'),
      tiles: document.querySelectorAll('.tile').length,
      charts: document.querySelectorAll('.chart-card svg').length,
      lists: document.querySelectorAll('.list-card').length,
      counted: Array.from(document.querySelectorAll('[data-count]')).map((node) => node.textContent),
    }))
    check('browser: the board goes live and counts its tiles', boardState.live && boardState.counted.length > 0, boardState.counted.slice(0, 4).join(' / '))
    check('browser: the board shows every tile, chart and list', boardState.tiles === BOARD.tiles.length && boardState.charts === BOARD.charts.length && boardState.lists === BOARD.lists.length, `${boardState.tiles} tiles, ${boardState.charts} charts, ${boardState.lists} lists`)
    check('browser: no console error on the board', boardErrors.length === 0, boardErrors.slice(0, 2).join(' | '))
    await boardPage.screenshot({ path: join(OUT, 'board.png'), fullPage: true })
    await boardPage.close()
  }
  await context.close()
  await instance.close()
  void page
}

/**
 * The axis-fit check: every y-axis tick must start inside the viewBox. The renderer
 * solves its left gutter from the widest label; the control replays the old constant,
 * which is how this check was proved able to fail (a deck plotting `2 000 мс` printed
 * `000 мс`).
 */
function chartAxisFits() {
  const chart = chartSvg({ kind: 'bar', unit: 'мс', data: [{ label: 'без кэша', value: 1193 }, { label: 'с кэшем', value: 46 }], width: 1240, height: 400 })
  const ticks = [...chart.svg.matchAll(/<text x="([0-9.]+)" y="[0-9.]+" text-anchor="end"[^>]*>([^<]*)</g)]
  if (ticks.length === 0) {
    check('chart: the axis prints tick labels at all', false, 'no end-anchored label in the SVG')
    return
  }
  const measured = Number(ticks[0][1]) + 12
  const gutter = CONTROL === 'before-axis-fix' ? PRE_FIX_GUTTER : measured
  // 8 px per character at the 13 px mono size; the label ends 12 px left of the axis.
  const starts = ticks.map(([, , label]) => gutter - 12 - label.length * 8)
  const leftmost = Math.min(...starts)
  check('chart: every axis tick fits inside the viewBox', leftmost >= 0, `gutter ${gutter}px, leftmost label starts at ${leftmost}px`)
}

export { proveInBrowser, chartAxisFits }
