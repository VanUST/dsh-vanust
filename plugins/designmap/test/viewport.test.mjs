/*
PROOF: a design-map page opens framed to its own bounds instead of to another window's viewport
Behavior: fitAppState turns a page's element bounds and the stage size into the appState the
  frame applies on load: every visible element lands inside the band the Excalidraw toolbar and
  footer do not cover, with VIEW_PADDING around it. A page smaller than the stage stays at 100%;
  an empty page has no fit (the caller keeps the scene's viewport). A workflow-sized fixture page
  (2302x1340) framed into the panel's 948x787 stage is fully visible, while the scroll/zoom the
  file carries from its last editor (scrollX -89, zoom 1) puts it 49 px outside the stage - the
  measured defect this fit removes.
Fails when: the fit no longer contains the page, zooms a small page above 100%, or the stored
  viewport passes the containment check (meaning the check cannot see the defect).
Production path: plugins/designmap/client/viewport.js, page-view.jsx postLoad/fitView.
*/
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contentBounds, fitAppState, VIEW_BOTTOM_INSET, VIEW_PADDING, VIEW_TOP_INSET } from '../client/viewport.js'

const STAGE = { width: 948, height: 787 }
const EPSILON = 1

/** Where a scene point lands on screen for an appState (Excalidraw's mapping). */
function screenPoint(x, y, view) {
  const zoom = view.zoom?.value ?? 1
  return { x: (x + view.scrollX) * zoom, y: (y + view.scrollY) * zoom }
}

function assertFramed(bounds, view, stage, label) {
  const zoom = view.zoom?.value ?? 1
  const topLeft = screenPoint(bounds.x0, bounds.y0, view)
  const bottomRight = screenPoint(bounds.x1, bounds.y1, view)
  const left = VIEW_PADDING - EPSILON
  const right = stage.width - VIEW_PADDING + EPSILON
  const top = VIEW_TOP_INSET + VIEW_PADDING - EPSILON
  const bottom = stage.height - VIEW_BOTTOM_INSET - VIEW_PADDING + EPSILON
  assert.ok(topLeft.x >= left && topLeft.y >= top, `${label}: the page starts inside the stage (${topLeft.x.toFixed(1)}, ${topLeft.y.toFixed(1)})`)
  assert.ok(bottomRight.x <= right && bottomRight.y <= bottom, `${label}: the page ends inside the stage (${bottomRight.x.toFixed(1)}, ${bottomRight.y.toFixed(1)})`)
  assert.ok(zoom > 0 && zoom <= 1, `${label}: zoom stays in (0, 1] (${zoom})`)
}

test('bounds ignore deleted and malformed elements', () => {
  const bounds = contentBounds([
    { x: 10, y: 20, width: 100, height: 50 },
    { x: 500, y: 500, width: 10, height: 10, isDeleted: true },
    { x: 'nope', y: 0, width: 10, height: 10 },
    null,
  ])
  assert.deepEqual(bounds, { x0: 10, y0: 20, x1: 110, y1: 70 })
  assert.equal(contentBounds([]), null)
  assert.equal(contentBounds(null), null)
})

test('a page larger than the stage is framed inside the visible band', () => {
  const bounds = { x0: 40, y0: 20, x1: 2342, y1: 1360 }
  const view = fitAppState([{ x: 40, y: 20, width: 2302, height: 1340 }], STAGE.width, STAGE.height)
  assertFramed(bounds, view, STAGE, 'large page')
  // The centre of the page sits in the centre of the band, not of the raw stage.
  const centre = screenPoint((bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2, view)
  const bandCentreY = (VIEW_TOP_INSET + (STAGE.height - VIEW_BOTTOM_INSET)) / 2
  assert.ok(Math.abs(centre.x - STAGE.width / 2) < EPSILON, 'horizontally centred')
  assert.ok(Math.abs(centre.y - bandCentreY) < EPSILON, 'vertically centred in the visible band')
})

test('a page that already fits is not enlarged', () => {
  const view = fitAppState([{ x: 40, y: 40, width: 300, height: 200 }], STAGE.width, STAGE.height)
  assert.equal(view.zoom.value, 1)
  assertFramed({ x0: 40, y0: 40, x1: 340, y1: 240 }, view, STAGE, 'small page')
})

test('an empty page or a stage too small to frame has no fit', () => {
  assert.equal(fitAppState([], STAGE.width, STAGE.height), null)
  assert.equal(fitAppState([{ x: 0, y: 0, width: 10, height: 10 }], 40, 40), null)
})

test('a workflow-sized page: the stored viewport is clipped, the fit is not', () => {
  // The fixture page lives in the test's own temp directory; the tree carries no drawing.
  const dir = mkdtempSync(join(tmpdir(), 'viewport-fixture-'))
  try {
    const fixture = join(dir, 'workflow.excalidraw')
    writeFileSync(fixture, JSON.stringify({
      elements: [{ x: 40, y: 20, width: 2302, height: 1340 }],
      appState: { scrollX: -89, scrollY: 0, zoom: { value: 1 } },
    }))
    const scene = JSON.parse(readFileSync(fixture, 'utf8'))
    const bounds = contentBounds(scene.elements)
    assert.ok(bounds !== null)
    // RED FIXTURE: the stored viewport (scrollX -89, zoom 1) puts the page 49 px left of a
    // 948-wide stage - the clipped first paint the owner saw.
    const stored = { scrollX: scene.appState.scrollX, scrollY: scene.appState.scrollY, zoom: scene.appState.zoom }
    const storedLeft = screenPoint(bounds.x0, bounds.y0, stored).x
    assert.ok(storedLeft < 0, `the stored viewport starts the page outside the stage (measured ${storedLeft.toFixed(1)})`)
    // The fix contains the same page in the same stage.
    const fitted = fitAppState(scene.elements, STAGE.width, STAGE.height)
    assertFramed(bounds, fitted, STAGE, 'workflow')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
