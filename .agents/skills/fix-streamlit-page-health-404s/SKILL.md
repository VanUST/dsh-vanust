---
name: "fix-streamlit-page-health-404s"
description: "Diagnose and remove per-page /<Page>/_stcore/health|host-config 404s in a Streamlit 1.61 st.navigation app, and tell a 'header-only' page apart from one still running."
whenToUse: "A Streamlit 1.6x app with st.navigation(url_path=...) logs a 404 for /<Page>/_stcore/health (and host-config) on every page while /_stcore/health is 200, or a page renders only its headers and is called broken."
metadata:
  evolvedFrom: "task-mw4vszuw-rgdcn6, session 9780f5a4-9c35-4985-974e-25b4c36587d3; local Streamlit 1.61 image, Playwright network proof, debug_ui/patch_streamlit_index.py"
  evolvedAt: "2026-11-06T12:09:57.125Z"
---

# Fix Streamlit per-page _stcore 404s

## Symptom
Root `/_stcore/health` = 200, but every page load also requests `/<Page>/_stcore/health` and `/<Page>/_stcore/host-config` and gets 404 before retrying at the root. Navigation still works, so it looks harmless, but the console shows errors and the probes are noise.

## Root cause (verified in Streamlit 1.61.0)
- Frontend bundle `streamlit/static/static/js/index.*.js`: `GS()` builds the probe list from `window.__streamlit.BACKEND_BASE_URL` and falls back to `window.location` when it is unset. The OSS server does not inject that value.
- With a one-segment page path the probe list is `[/Page, /]`: the first health check is `/Page/_stcore/health`.
- `web/server/starlette/starlette_routes.py` registers `_stcore/health` and `_stcore/host-config` only at the root; `starlette_static_routes.py` deliberately returns 404 (no SPA fallback) for any path ending in those suffixes.

## Fix
Inject the app root as the backend base into the served `index.html` before the module script runs:

```html
<script>
  window.__streamlit = Object.assign({}, window.__streamlit,
    {BACKEND_BASE_URL: window.location.origin + "/"});
</script>
```

Rules:
- Locate the file with `streamlit.file_util.get_static_dir()` + `index.html`; never hardcode the site-packages path.
- `BACKEND_BASE_URL` must be ABSOLUTE: `new URL("/")` throws. Use `window.location.origin + "/"`.
- Insert before `<script type="module"`, use an idempotent marker, and exit non-zero only with a warning when the anchor is missing (a Streamlit upgrade changed the page) — the UI must still boot.
- Call the patcher from `start.sh` before `streamlit run` with `|| true`. The patch lives in the container filesystem, so the image must be REBUILT; a restart alone will not include the new file.

## Prove it
1. Recreate the container from the built image (fresh filesystem), so start.sh applies the patch; confirm the log line and `curl /<Page> | grep -c '<marker>'` = 1.
2. Playwright: open `http://host:<port>/<Page>` directly, wait for the run to finish, then read network requests. Expected: only `/_stcore/health` and `/_stcore/host-config` (200), no `/<Page>/_stcore/*`; console errors 0.
3. Click a sidebar link to prove client-side navigation still works and page URLs are unchanged.
4. Idempotency: run the patcher twice more; the marker count stays 1.

## Trap: "header-only" page may just be running
Streamlit shows a square Stop button in the top-right WHILE the script runs. If a screenshot/audit says a page is header-only but the screenshot has that Stop control, the page was captured mid-run — do not chase a rendering bug. Look for `@st.cache_data(..., show_spinner=False)` on slow reads (large log parse, HTTP stats) and give them a visible spinner; then re-test with a realistic data volume and wait for the Stop button to disappear.
