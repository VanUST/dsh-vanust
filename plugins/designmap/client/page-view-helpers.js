/**
 * PURPOSE
 *   Constants and pure helpers of the design-map page editor: timings, look, finding limit,
 *   a blank scene and the repair-readiness check.
 *
 * INPUTS
 *   A page name or a readability finding repair object.
 *
 * OUTPUTS
 *   The editor constants, a blank Excalidraw scene, and whether a repair can be applied.
 *
 * KEYWORDS
 *   designmap, page editor, scene, readability repair
 */
const SAVE_DEBOUNCE_MS = 500
/**
 * How long after a page is posted into the frame a change is treated as the frame's own load
 * echo, not as a human edit.
 *
 * MEASURED: the vendored frame emits `change` shortly after `loaded` even for a scene nobody
 * touched (Excalidraw normalizes the elements while loading them, so its own JSON comparison
 * fails), and the panel saved that echo. Harmless while it writes the same geometry - and
 * destructive when a Fix or Tidy command has just written a repaired file: the queued echo
 * save lands afterwards and puts the old scene back (measured 2026-11-27: n2 280 -> 60 -> 280
 * after one Fix click). The frame suppresses its own changes for 700 ms; this window also
 * covers the 450 ms change debounce.
 */
const LOAD_SETTLE_MS = 1500
const LOOK = { surface: '#ffffff' }
const MAX_SHOWN_FINDINGS = 30

function blankScene(page) {
  return { type: 'excalidraw', version: 2, elements: [], appState: { gridSize: null, viewBackgroundColor: '#ffffff' }, files: {}, page }
}

function repairIsReady(repair) {
  if (repair === null || typeof repair !== 'object' || typeof repair.op !== 'string') return false
  return !Object.values(repair).some((value) => typeof value === 'string' && value.includes('<'))
}

export { SAVE_DEBOUNCE_MS, LOAD_SETTLE_MS, LOOK, MAX_SHOWN_FINDINGS, blankScene, repairIsReady }
