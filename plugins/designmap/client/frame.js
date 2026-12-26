/**
 * The vendored Excalidraw frame, loaded from this package.
 *
 * The editor runs in an iframe `srcdoc` so it cannot reach the workspace: the panel is
 * the only bridge. The frame reports its own changes and the panel turns them into the
 * overlay deltas the host command accepts (see client/excalidraw.js).
 *
 * The frame bundle is addressed through the module system's revisioned route, the same
 * way the viewer addressed it before; a relative `plugins/...` would resolve against the
 * document and break under a path prefix.
 */
import { patchUnloadRegistration, patchViewportApi } from './bundle-patch.js'

const PKG = '@cc/dsh-designmap'
export const FRAME_FILE = 'client.frame.js'
export const FRAME_SOURCE = 'design-map-frame'
export const PANEL_SOURCE = 'design-map-panel'

/** Fetch the frame bundle text for the running revision of this package. */
export async function loadFrameText(fetchImpl = globalThis.fetch) {
  const boot = globalThis.__DSH_BOOT__
  const entry = (boot?.entries ?? []).find((row) => row?.id === PKG)
  const rev = entry === undefined ? null : new URL(entry.url, location.href).searchParams.get('rev')
  const url = `/plugins/${PKG}/${FRAME_FILE}${rev === null ? '' : `?rev=${encodeURIComponent(rev)}`}`
  const response = await fetchImpl(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`excalidraw frame HTTP ${response.status}`)
  return response.text()
}

/**
 * A viewport-only message for the frame: move the camera, keep the scene.
 *
 * The scene, the selection and Excalidraw's undo history are untouched, so Fit is a view
 * action rather than a reload. The panel posts this after the frame has mounted (its own
 * page load already carries a fitted appState, so the first paint is framed).
 */
export const VIEWPORT_MESSAGE = 'viewport'

/**
 * A focus request for the frame: focus Excalidraw's own container, not just the iframe.
 *
 * MEASURED: `iframe.focus()` puts the keyboard into the frame document with BODY as its
 * activeElement, and Excalidraw's key handlers live on the container (tabindex 0). A Space
 * keydown then reaches BODY and pans nothing; after a click the active element is the
 * container and the same Space+drag pans. The panel therefore asks the frame to focus the
 * container (the sandbox gives it no direct access).
 */
export const FOCUS_MESSAGE = 'focus'

/**
 * The iframe document: a bare root the frame bundle mounts into, plus the chrome rules.
 *
 * THE PAGE IS ALWAYS AN EDITOR. There is no read mode any more: the panel mounts an editable
 * canvas, a drag is saved on the same debounce as a typed label, and the file cannot change
 * only when the host refuses the write. What is hidden is the editor's own entry points the
 * panel replaces: the hamburger menu (its actions are the panel's), the help icon and the
 * hint viewer. The drawing toolbar, undo/redo and zoom stay: they are the editor the page is.
 */
export function frameDocument(script, look = { surface: '#ffffff' }) {
  // The bundle's beforeunload registration is stripped here, after a marker check
  // (bundle-patch.js): a re-vendored bundle refuses by name instead of silently printing the
  // unload violation once per frame build.
  const safe = patchViewportApi(patchUnloadRegistration(script)).replaceAll('</script', '<\\/script')
  const background = /^#[0-9a-f]{3,8}$/iu.test(String(look?.surface ?? '')) ? look.surface : '#ffffff'
  const editorChrome = [
    '.HintViewer',
    '.dropdown-menu-button',
    '.help-icon',
  ].join(',')
  // The relay speaks the panel's own message source, so the two scripts cannot answer each
  // other. It is appended AFTER the bundle: the API it needs is set by the bundle's mount.
  const viewportRelay = [
    '<script>window.addEventListener("message", function (event) {',
    '  var data = event.data',
    `  if (data === null || typeof data !== "object" || data.source !== ${JSON.stringify(PANEL_SOURCE)}) return`,
    '  if (data.type === ' + JSON.stringify(FOCUS_MESSAGE) + ') {',
    '    var container = document.querySelector(".excalidraw")',
    '    if (container !== null && typeof container.focus === "function") container.focus({ preventScroll: true })',
    '    return',
    '  }',
    '  if (data.type !== ' + JSON.stringify(VIEWPORT_MESSAGE) + ') return',
    '  var api = window.__designMapApi',
    '  var view = data.appState',
    '  if (api === null || typeof api !== "object" || typeof api.updateScene !== "function") return',
    '  if (view === null || typeof view !== "object") return',
    '  var next = {}',
    '  if (typeof view.scrollX === "number") next.scrollX = view.scrollX',
    '  if (typeof view.scrollY === "number") next.scrollY = view.scrollY',
    '  if (view.zoom !== null && typeof view.zoom === "object" && typeof view.zoom.value === "number") next.zoom = { value: view.zoom.value }',
    '  if (Object.keys(next).length > 0) api.updateScene({ appState: next })',
    '})</script>',
  ].join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body,#root{height:100%;margin:0;background:${background};overflow:hidden}
${editorChrome}{display:none!important}
</style></head><body><div id="root"></div><script>${safe}</script>${viewportRelay}</body></html>`
}