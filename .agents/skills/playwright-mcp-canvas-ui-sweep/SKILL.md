---
name: "playwright-mcp-canvas-ui-sweep"
description: "Drive and audit a canvas/editor web UI through Playwright MCP, with absolute screenshot paths, mouse drags, viewport positioning and safe cleanup."
whenToUse: "When a task asks for an evidence-backed browser sweep of a canvas editor (labeler-style) or a Streamlit debug UI using Playwright MCP, especially when drawing boxes, zooming, panning and cleaning up test writes."
metadata:
  evolvedFrom: "autolabel_pipeline active-pipeline sweep, 2026-11-06, sessions db-ui 14080 / debug-ui 14081"
  evolvedAt: "2026-11-06T11:17:55.327Z"
---

# Playwright MCP canvas UI sweep

Use when you must test a canvas editor or Streamlit app through Playwright MCP and leave production data unchanged.

## Setup traps
1. Playwright MCP screenshot paths resolve against the MCP server cwd (often /home/<user>), NOT the session cwd. Always pass an absolute path: `/abs/workspace/reports/<dir>/screens/01.png`. A relative path fails with ENOENT after the screenshot actually ran.
2. `browser_evaluate` takes a `function` argument (a JS function literal), not `expression`. Wrap DOM reads in `() => ({...})`.
3. `browser_network_request` takes `index` (1-based from `browser_network_requests`), and `part: "request-body" | "response-body"`.
4. Use `browser_run_code_unsafe` with `async (page) => { ... }` to reach the real Playwright API: `page.mouse.move/down/up/wheel`, `page.keyboard.down/up`, `page.context().browser().newContext()`, `page.on('response')`, `page.reload`.

## Canvas interactions
5. Before any coordinate action, scroll the canvas into view and read its live rect:
   `page.evaluate(() => { const s=document.getElementById('viewer-stage'); const top=s.getBoundingClientRect().top+window.scrollY; window.scrollTo(0, Math.max(0, top-110)); })`
   then `getBoundingClientRect()` of the stage/image. Without this, a restored scroll position makes the box y negative and drags miss the stage silently (observed: region marquee did nothing).
6. Draw/move/resize with `mouse.move -> down -> several move steps -> up`; one big jump can be treated as a click. Check live state mid-drag (during snapshot), not only after mouseup.
7. A click at the canvas edge may hit a sticky toolbar. Keep the stage top around 100-150 px and target points inside the image rectangle.
8. For a drag that must be a selection, verify the marquee element's hidden/style mid-drag and the selected element's class after release; "status text" may be a stale hidden HUD.
9. Ctrl+LMB and middle-button pan; Ctrl+wheel or Z-mode wheel zooms; plain wheel scrolls the page. Verify with the viewer transform `translate(...) scale(...)`.

## Native dialogs
10. Playwright MCP intercepts `window.confirm`. Register `page.on('dialog', async d => { msg=d.message(); await d.dismiss(); })` before clicking; the tool may still report a modal state, but the dismiss runs. If it does not, call `browser_handle_dialog({accept:false})` while the modal state is reported.

## Streamlit debug UI
11. Streamlit root health is `/_stcore/health` (200); per-page `/<Page>/_stcore/health` and `/<Page>/_stcore/host-config` are 404 by design of the app's base path. Do not report them as a page crash by themselves.
12. Wait 5-8 s on first navigation and after "Inspect" clicks; the page title is "Streamlit" while it is still loading. Re-read after the real title appears.

## Safety and cleanup
13. Never click Finish/Approve/Delete/Reject on production data. Open the dialog and cancel if a cancel exists; if not, mark BLOCKED with the exact reason.
14. Record a baseline through the app's own read APIs before writing (e.g. GET .../boxes, .../events). After testing, delete the test track/event through the UI (Shift+Delete, event menu "Удалить событие") and re-read the APIs to prove 0/0.
15. Verify persistence with a reload before claiming a save works; an optimistic DOM update can disappear. Escape on a post-draw identity flow cancels and removes the new box — that can look like "my box vanished".
16. Collect console errors and `response.status()>=400` for the whole page life; quote status + URL, not just "console errors".
