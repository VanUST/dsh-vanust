---
name: "offline-plotly-3d-viewer-proof"
description: "Build a self-contained offline Plotly 6.6 3D page (inline JS + base64 arrays) and prove orbit/pan/zoom, colour modes and layer toggles in Playwright."
whenToUse: "Use when a review needs an interactive local 3D/2D Plotly page with no CDN, or when Plotly gl3d appears unresponsive and you must prove orbit/zoom/pan actually changed the camera."
metadata:
  evolvedFrom: "task-mwdkfzlf-odw4j7 INTERACTIVE-MAP-VIEWER (session 7e05247b); built tools/viewer/{mapdata,page,build_viewer}.py, verified seq__uavid__seq1/b0 and uzh/b0 in Playwright."
  evolvedAt: "2026-11-12T13:29:48.681Z"
---

# Offline Plotly 3D viewer, proven in Playwright

## Build the page

1. Do NOT name the page module `html.py` if the script directory is on `sys.path`
   (e.g. `tools/viewer/`). `import http.server` then imports your `html.py` instead of the
   stdlib and dies with a SyntaxError. Name it `page.py`.
2. Inline Plotly instead of using `include_plotlyjs`:
   `Path(plotly.__file__).parent / "package_data" / "plotly.min.js"` contains the full
   bundle (~4.8 MB for 6.6.0). Put it verbatim inside `<script>...</script>`.
   It contains no `</script>` (check `js.count('</script>') == 0`).
3. Embed arrays as base64 inside `<script id="payload" type="application/json">`:
   - Python: `base64.b64encode(np.ascontiguousarray(a, dtype).tobytes()).decode()`
   - JS: `atob` -> `Uint8Array` -> `new Float32Array(bytes.buffer)` / `Uint8Array`.
   - Escape the JSON with `.replace("</", "<\\/")` before inserting it.
   - Do not call the base64 decoder on a numeric array; `atob` throws
     `InvalidCharacterError: The string to be decoded is not correctly encoded`.
     Dequantise quantised uint8 arrays with
     `Float32Array.from(bytes, v => v/255*max)`, not `f32(bytes)`.
4. Plotly gl3d gotchas:
   - `mesh3d` with `intensity`/`colorscale` shows a colorbar by default. Set
     `showscale:false` unless you want it (a stray green bar covering the plot is the tell).
   - Per-point RGB is `marker.color` as CSS strings (`rgb(r,g,b)`); numeric modes use
     `marker.color` numbers + `colorscale` + `cmin/cmax` + `marker.colorbar.title.text`.
   - To switch LOD, rebuild trace arrays and call `Plotly.react(gd, data, layout, config)`;
     to hide/show a layer, `Plotly.restyle(gd, {'visible':[v]}, [index])` or set
     `trace.visible='legendonly'` in a `Plotly.react` with the same data.
   - Put the plot target in its own absolutely positioned div
     (`#scene{position:absolute;inset:0}`) if you overlay a status label; keep controls outside.
5. Serving: `http.server.SimpleHTTPRequestHandler(directory=out)`; add
   `<link rel="icon" href="data:,">` so the favicon request does not log a console error.

## Prove it (Playwright MCP)

1. Screenshot paths must be inside an allowed root (`/home/iustimov/...`), not `/tmp`.
2. Navigate to the served URL and evaluate readiness/counts:
   `window.__VIEWER_READY`, `gd.data.length`, `gd.data[0].x.length`,
   `document.getElementById('status').textContent`.
3. Read `browser_console_messages(level='error')` with `all:false` so only the current page
   counts. Plotly may emit a Canvas2D `willReadFrequently` warning; that is not an error.
4. Prove interaction by comparing the actual camera, not by eyeballing the screenshot:
   - orbit: left-drag over `#scene`, compare `gd._fullLayout.scene.camera.eye`;
   - pan: right-drag, compare `gd._fullLayout.scene.camera.center`;
   - zoom: 4-5 `page.mouse.wheel(0, -800)` events with 120 ms pauses. A single wheel event
     often does not register in headless; five changed `camera.eye` reliably.
   Use `browser_run_code_unsafe` for mouse drags/wheels.
5. Prove the no-CDN claim with `browser_network_requests(static=True, filter='<port>')`:
   only the HTML request should appear. Plotly's bundle contains internal strings like
   `cdn.plot.ly` and `unpkg.com` (topojson/maki defaults); search for `<script src=` instead
   of grepping the whole HTML for CDN hostnames.
6. Click every mode/LOD button and assert the state changed (marker colour type, colorbar
   title, cloud length), not just that the click did not throw.
