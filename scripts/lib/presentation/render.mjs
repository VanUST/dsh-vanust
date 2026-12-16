import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderBoard } from '../../../plugins/presentation/render-board.mjs'
import { renderDeck, THEMES } from '../../../plugins/presentation/render-deck.mjs'
import { chartSvg } from '../../../plugins/presentation/charts.mjs'
import { OUT, CSS, CONTROL, check, DECK, BOARD } from './context.mjs'

function withoutComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
}

/** Chars the document must not carry: every one of them would be a network call. */
const EXTERNAL = [
  ['script src', /<script[^>]+\bsrc=/i],
  ['link href', /<link[^>]+\bhref=/i],
  ['@import', /@import\s/i],
  ['url(', /url\(/i],
  ['http(s) reference', /https?:\/\//i],
  ['module script', /<script[^>]*type=["']module["']/i],
]

/** Renders everything, writes the artifacts and returns the file paths. */
function renderArtifacts() {
  mkdirSync(OUT, { recursive: true })
  const files = {}
  const deck = renderDeck(DECK, { css: CSS })
  check('deck renders without errors', deck.errors.length === 0, deck.errors.join('; ') || `${deck.slides} slides`)
  check('deck holds every slide', deck.slides === DECK.slides.length, `${deck.slides}/${DECK.slides.length}`)
  check('deck has no warnings', deck.warnings.length === 0, deck.warnings.join('; '))
  if (deck.html !== null) {
    files.deck = join(OUT, 'deck.html')
    writeFileSync(files.deck, deck.html)
    const deckBody = withoutComments(deck.html)
    for (const [name, pattern] of EXTERNAL) {
      check(`deck is self-contained: no ${name}`, pattern.test(deckBody) === false)
    }
    check('deck carries one inline script', (deck.html.match(/<script/gi) ?? []).length === 1)
    check('deck declares a theme on the root', /<html[^>]+data-theme="ember"/.test(deck.html))
    check('deck names every slide for the overview', (deck.html.match(/data-number="/g) ?? []).length === deck.slides)
    check('deck reaches the print rules', /@media print/.test(deck.html) && /break-after:page/.test(deck.html) && /@page/.test(deck.html))
    check('deck exposes fragments for the steps', /data-frag/.test(deck.html))
  }

  // Five themes: each one renders, keeps its own id, and defines its own accent.
  // The accent is read from the STYLE SHEET, so a theme that forgot to override a
  // token is caught instead of merely being counted.
  const accents = new Map()
  for (const theme of THEMES) {
    const one = renderDeck({ ...DECK, theme }, { css: CSS })
    const ok = one.errors.length === 0 && one.theme === theme && one.html !== null && one.html.includes(`data-theme="${theme}"`)
    check(`theme ${theme} renders`, ok)
    const block = theme === 'ember'
      ? /:root, \[data-theme="ember"\]\{([\s\S]*?)\n\}/.exec(CSS)
      : new RegExp(`\\[data-theme="${theme}"\\]\\{([\\s\\S]*?)\\n\\}`).exec(CSS)
    const accent = block === null ? null : /--accent:([^;]+);/.exec(block[1])
    if (accent !== null) accents.set(theme, accent[1].trim())
  }
  check('five themes define five different accents', accents.size === 5 && new Set(accents.values()).size === 5, [...accents].map(([name, value]) => `${name}=${value}`).join(' '))

  // A visual slide whose SVG is built up ONE CELL AT A TIME: the fragment rule
  // inside an SVG must not clobber each group's own transform, so this fixture is
  // the fail-capable half of the cache-rack story.
  const cells = [0, 1, 2].map((index) =>
    `<g data-frag="dim" transform="translate(${40 + index * 180},60)"><rect width="140" height="90" rx="12" fill="none" stroke="var(--accent)"/><text x="70" y="56" text-anchor="middle" fill="var(--ink)" font-size="24">${index + 1}</text></g>`).join('')
  // The control replays the pre-fix rule (a CSS transform on an SVG group), so the
  // coordinate check below can be seen to fail.
  const svgCss = CONTROL === 'before-svg-fragment-fix' ? `${CSS}\nsvg [data-frag]{transform:translateY(10px) !important}` : CSS
  const svgDeck = renderDeck({ theme: 'ember', title: 'Кэш по ячейкам', slides: [
    { type: 'cover', title: 'Кэш по ячейкам' },
    { type: 'visual', title: 'Кэш заполняется по ячейкам', visual: { svg: `<svg viewBox="0 0 620 220">${cells}</svg>`, caption: 'каждая ячейка — пара ключ-значение' } },
  ] }, { css: svgCss })
  check('svg fragments render', svgDeck.errors.length === 0 && (svgDeck.html.match(/<g data-frag/g) ?? []).length === 3, `${(svgDeck.html.match(/<g data-frag/g) ?? []).length} groups`)
  if (svgDeck.html !== null) {
    files.svgFragments = join(OUT, 'svg-fragments.html')
    writeFileSync(files.svgFragments, svgDeck.html)
  }

  // A TIMED SCENE: the start state lives in the markup, the schedule in the tracks.
  // The control `motion-idle` renders it with autoplay off, which is the pre-feature
  // behaviour, so the "the scene starts on entry" check can be seen to fail.
  const motionScene = '<svg viewBox="0 0 900 320" role="img" aria-label="prefill and decode">'
    + '<g data-id="prompt" opacity="0.2"><rect x="40" y="60" width="320" height="60" rx="10" fill="none" stroke="var(--info)"/><text x="60" y="96" fill="var(--ink)" font-size="18">prompt</text></g>'
    + '<g data-id="kv" opacity="0"><rect x="40" y="170" width="320" height="24" rx="6" fill="var(--ok)"/></g>'
    + '<g data-id="out" opacity="0.2"><rect x="470" y="60" width="120" height="60" rx="10" fill="none" stroke="var(--accent)"/></g>'
    + '</svg>'
  const motionSpec = {
    theme: 'ember', title: 'Timed scene', slides: [
      { type: 'cover', title: 'Timed scene' },
      { type: 'content', title: 'Scene', motion: {
        svg: motionScene,
        duration: 3400,
        autoplay: CONTROL !== 'motion-idle',
        captions: [{ at: 0, dur: 1000, text: 'one' }, { at: 1500, dur: 1000, text: 'two' }],
        tracks: [
          { target: 'prompt', at: 0, dur: 800, to: { opacity: 1 } },
          { target: 'kv', at: 1200, dur: 800, to: { opacity: 0.9 } },
          { target: 'out', at: 2400, dur: 600, to: { opacity: 1 } },
        ],
      } },
    ],
  }
  const motionDeck = renderDeck(motionSpec, { css: CSS })
  check('motion scene renders', motionDeck.errors.length === 0 && motionDeck.html !== null, motionDeck.errors.join('; ') || 'ok')
  if (motionDeck.html !== null) {
    files.motion = join(OUT, 'motion.html')
    writeFileSync(files.motion, motionDeck.html)
    check('motion scene carries its schedule', (motionDeck.html.match(/motion__spec/g) ?? []).length === 2 && /"tracks"/.test(motionDeck.html))
    check('motion scene has play and replay controls', /data-motion="toggle"/.test(motionDeck.html) && /data-motion="replay"/.test(motionDeck.html))
  }
  const unknownTarget = renderDeck({ slides: [{ title: 'x', motion: { svg: '<svg><g data-id="a"/></svg>', tracks: [{ target: 'nope', at: 0, dur: 100, to: { opacity: 1 } }] } }] }, { css: CSS })
  check('negative: a motion track naming a target that is not in the scene is an error', unknownTarget.errors.some((error) => /not in the scene/.test(error)), unknownTarget.errors[0] ?? '')

  const board = renderBoard(BOARD, { css: CSS })
  check('board renders without errors', board.errors.length === 0, board.errors.join('; ') || `${board.tiles} tiles, ${board.charts} charts`)
  check('board draws every chart', board.charts === BOARD.charts.length, `${board.charts}/${BOARD.charts.length}`)
  if (board.html !== null) {
    files.board = join(OUT, 'board.html')
    writeFileSync(files.board, board.html)
    const boardBody = withoutComments(board.html)
    for (const [name, pattern] of EXTERNAL) {
      check(`board is self-contained: no ${name}`, pattern.test(boardBody) === false)
    }
    for (const kind of ['bar', 'line', 'donut', 'sparkline']) {
      check(`board draws a ${kind} chart`, new RegExp(`chart-card`).test(board.html) && new RegExp(kind).test(BOARD.charts.map((c) => c.kind).join(',')))
    }
    check('board reaches the print rules', /@media print/.test(board.html))
  }

  // NEGATIVE CONTROLS: the renderer refuses instead of guessing.
  const injected = renderDeck({ slides: [{ title: '<script>alert(1)</script> & "q"', lede: '<b>x</b> **b**' }] }, { css: CSS })
  check('positive: spec text is escaped, not executed',
    injected.html !== null && injected.html.includes('&lt;script&gt;') && injected.html.includes('&amp;') && !/<script>alert\(1\)/.test(injected.html))
  const empty = renderDeck({ slides: [] }, { css: CSS })
  check('negative: a deck with no slides is refused', empty.html === null && empty.errors.length > 0, empty.errors[0] ?? '')
  const brokenType = renderDeck({ slides: [{ type: 'nonsense', title: 'x' }] }, { css: CSS })
  check('negative: an unknown slide type is named and the document is degraded', brokenType.errors.some((error) => /unknown type/.test(error)), brokenType.errors[0] ?? '')
  const noTitle = renderDeck({ slides: [{ kicker: 'k' }] }, { css: CSS })
  check('negative: a slide without a title is reported', noTitle.errors.some((error) => /no title/.test(error)))
  const badDonut = chartSvg({ kind: 'donut', data: [] })
  check('negative: an empty donut is an error, not an empty circle', badDonut.svg === '' && badDonut.errors.length > 0, badDonut.errors[0] ?? '')
  const badBoard = renderBoard({ theme: 'nope', tiles: [] }, { css: CSS })
  check('negative: a board with nothing to show is refused', badBoard.html === null && badBoard.errors.length > 0, badBoard.errors[0] ?? '')
  const unknownTheme = renderDeck({ ...DECK, theme: 'neon' }, { css: CSS })
  check('negative: an unknown theme falls back with a warning', unknownTheme.theme === 'ember' && unknownTheme.warnings.length > 0, unknownTheme.warnings[0] ?? '')
  return files
}

export { renderArtifacts }
