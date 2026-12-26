/**
 * Viewport framing for the page editor.
 *
 * THE PANEL FRAMES A DRAWING; IT DOES NOT RESTORE A DESKTOP. An Excalidraw scene file carries
 * the `scrollX`/`scrollY`/`zoom` of the window it was last edited in (the vendored frame copies
 * exactly those fields back into the file). A page drawn in a 1920-wide window therefore opened
 * clipped in the 948-wide panel: measured on workflow.excalidraw, a 2302x1340 page at zoom 1
 * with scrollX -89 started 49 px left of the stage and lost 1354 px on the right, and the
 * owner had no Fit control (the frame hides the Excalidraw menu, where "zoom to fit" lives).
 * The panel now computes the page's own bounds and posts a viewport that contains them.
 *
 * THE FRAME IS AN IFRAME: the canvas area is the whole stage, but Excalidraw floats its drawing
 * toolbar over the top and the zoom/undo footer over the bottom. Content centred in the full
 * rectangle hides under them, so the fit reserves those bands and a small margin.
 *
 * The mapping is Excalidraw's: screenX = (sceneX + scrollX) * zoom (measured against the saved
 * scene and the rendered page). Scroll is in scene units and the zoom is the usual
 * `{ value }` object appState uses.
 */

/** Free space left around the page inside the visible canvas. */
export const VIEW_PADDING = 24
/** The band Excalidraw's floating drawing toolbar covers at the top of the stage. */
export const VIEW_TOP_INSET = 64
/** The band its zoom and undo footer covers at the bottom of the stage. */
export const VIEW_BOTTOM_INSET = 48
/** Never zoom out past this: below it the page is a grey smear and the file is unreadable. */
export const MIN_ZOOM = 0.05

/** The union of the visible elements' boxes, or null for an empty page. */
export function contentBounds(elements) {
  if (!Array.isArray(elements)) return null
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const element of elements) {
    if (element === null || typeof element !== 'object' || element.isDeleted === true) continue
    const x = Number(element.x)
    const y = Number(element.y)
    const width = Number(element.width)
    const height = Number(element.height)
    if (![x, y, width, height].every(Number.isFinite)) continue
    if (width < 0 || height < 0) continue
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x + width)
    y1 = Math.max(y1, y + height)
  }
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return null
  return { x0, y0, x1, y1 }
}

/**
 * The appState that fits every element of `elements` inside a `width` x `height` stage.
 *
 * Zoom is floored to a whole percent so the page never lands a hair outside the reserved
 * area; the scroll centres the page inside that area after the flooring. Returns null when
 * there is nothing to frame, so the caller can keep the scene's own viewport.
 */
export function fitAppState(elements, width, height) {
  const bounds = contentBounds(elements)
  if (bounds === null) return null
  const stageWidth = Number(width)
  const stageHeight = Number(height)
  if (!Number.isFinite(stageWidth) || !Number.isFinite(stageHeight)) return null
  if (stageWidth < VIEW_PADDING * 2 + 40 || stageHeight < VIEW_TOP_INSET + VIEW_BOTTOM_INSET + 40) return null
  const innerWidth = stageWidth - VIEW_PADDING * 2
  const innerHeight = stageHeight - VIEW_TOP_INSET - VIEW_BOTTOM_INSET - VIEW_PADDING * 2
  const spanX = Math.max(1, bounds.x1 - bounds.x0)
  const spanY = Math.max(1, bounds.y1 - bounds.y0)
  const rawZoom = Math.min(innerWidth / spanX, innerHeight / spanY, 1)
  const zoom = Math.max(MIN_ZOOM, Math.min(1, Math.floor(rawZoom * 100) / 100))
  const centreX = (bounds.x0 + bounds.x1) / 2
  const centreY = (bounds.y0 + bounds.y1) / 2
  const screenCentreY = (VIEW_TOP_INSET + (stageHeight - VIEW_BOTTOM_INSET)) / 2
  return {
    zoom: { value: zoom },
    scrollX: stageWidth / (2 * zoom) - centreX,
    scrollY: screenCentreY / zoom - centreY,
  }
}
