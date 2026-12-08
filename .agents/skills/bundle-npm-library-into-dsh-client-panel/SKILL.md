---
name: "bundle-npm-library-into-dsh-client-panel"
description: "Prove a third-party npm UI library (e.g. @xyflow/react) can ship inside a DSH client plugin panel: measure the shell's React, bundle it as a __ModuleLoader__ factory with react external, and test it on the real loader in a browser."
metadata:
  evolvedFrom: "agent-session"
  evolvedAt: "2026-11-16T10:44:15.807Z"
---

# Bundle an npm library into a DSH client panel (fetch-first)

Use when a client plugin panel needs a third-party renderer (React Flow, a chart lib, an editor
core) and you must prove it loads from the DSH shell before writing feature code. The goal is a
working spike + measured bundle size + a named host-API path, not the panel itself.

## 1. Measure the runtime React, never the package.json

The plugin factory's `require('react')` is resolved from the shell's `staticModules` seed table,
which is built inside the served frontend bundle:

```bash
R=/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets
grep -o 'version:"[0-9.]*"' $R/index-*.js | sort | uniq -c
grep -o 'function qJ(){return{[^}]*}}' $R/index-*.js
```

`qJ()` is the seed table (`react:rS, "react/jsx-runtime":aS, "react-dom":fS,
"react-dom/client":mS, @deepseek-ai/cordis, zod, @tanstack/react-virtual, four dsh-ui-* packages`).
Confirm `rS` is that React namespace (`rS=Qu(...)` right after `Ae.version="..."`).

The live `:3080` index needs the one-time launch token (401 otherwise), but `/assets/*` is served
unauthenticated: navigate a browser to `:3080` and `fetch('/assets/index-*.js')`, hash it with
`crypto.subtle.digest`, and compare with `sha256sum` of the installed file. That is a measured
probe of the exact bytes the running server serves; quote bytes + sha256 + the `Ae.version`
snippet. Do not restart or install into `:3080`.

## 2. Bundle the library (esbuild, react external)

The library must be INSIDE the panel bundle. It is not a seed word, and `dsh.client.external`
cannot map an npm package: `parseDshClient` only records strings and `orderByModuleGraph` only
reorders rows that already exist; runtime `require` still throws
`require("pkg") missed the module table`.

`src/entry.jsx` (the whole factory body: imports, scene → nodes, mount):

```bash
node build.mjs   # esbuild 0.25.x
# entryPoints: src/entry.jsx, bundle: true, format: 'cjs', platform: 'browser',
# external: ['react','react-dom','react-dom/client','react/jsx-runtime'],
# loader: { '.css': 'text' }, jsx: 'automatic', jsxImportSource: 'react',
# define: { 'process.env.NODE_ENV': '"production"' }
```

Then wrap the CJS output (this makes esbuild's free `require("react")` resolve through the
loader; do NOT use `format: 'iife'` with externals):

```js
window.__ModuleLoader__.load({
  id: "<pkg>",
  factory(require) {
    …cjs body…
  },
});
```

Bundle the library's CSS as text (`import css from '<lib>/dist/style.css'`) and inject one
`<style>` in the factory. Report raw / minified / gzip sizes (build a second `minify: true`
in memory) and measure the library-only size for the marginal cost.

## 3. Run it on the REAL loader, locally

Vendor `@deepseek-ai/dsh-client-modules/lib/client.js` (25 KB) into the spike, and copy the
queue facade from its `bootInjections` (`mode:'queue'`, `load`, `create`); do not mock the
module system. The page loads: seed bundle (react 18.x namespace object) → vendored modules
bundle → spike bundle, then:

```js
const system = window.__ModuleLoader__.create({
  boot: { rev: 'spike-1', release: { version: 'spike' },
          entries: [{ id, url: `/plugins/${id}/client.js?rev=spike-1`, rev: 'spike-1' }],
          batches: [{ phase: 'application', url: '/bundle/client.js?rev=spike-1', rev: 'spike-1', entries: [id] }] },
  staticModules: window.__SPIKE_SEED__,
})
window.__SPIKE_READY__ = system.import(id, '', {})
```

The seed bundle exposes `{react, 'react-dom', 'react-dom/client', 'react/jsx-runtime'}` from the
same React version measured in step 1. Inside the factory set
`window.__SPIKE_FACTORY_PROBE__.reactVersion = React.version`; outside, `system.seed.get('react')`
is reachable at runtime (TS `private` is a plain property) if you need a second probe.

## 4. Negative control

Build the same entry with the library external (`external: [..., '<lib>']`) and load it in a
second page. Expect the exact loader refusal at materialization:

```
client-modules: require("<lib>") missed the module table — not a platform seed word,
not a materialized module, and no registered package factory …
```

Quote it. This is what proves "must be bundled", not a guess.

## 5. Prove behaviour in the browser

Expose a `window.__SPIKE_TEST__` bridge (`getNodes`, `getDeltas`, `getViewport`, `getFit`,
`getNodeRects`, `getPaneRect`), drive it with Playwright MCP (`browser_run_code_unsafe` +
`page.mouse`), and report numbers: initial fit viewport + screen rects inside the pane, one-node
drag delta `{id, position}` and the overlay patch `{id, x, y}`, wheel zoom before/after, drag pan
before/after. Check console messages are 0 and network is localhost only (no CDN).
`@axe-core/playwright` in the kit: create `browser.newContext()` first.

## Traps

- The served React is 18.3.1 even if the frontend package.json says `^18.2.0`; never use React 19
  APIs. Verify peers (`npm view <lib> peerDependencies`).
- The library's own routed edges/geometry may violate a fixed-scene contract; custom edge
  components that draw supplied points + `EdgeLabelRenderer` work, and offsetting incident
  endpoints during a drag keeps it attached without re-routing.
- Overlay/file writes: `remote.workspaceFiles` is read-only; writes go through
  `remote.commands.execute(sessionId, '/<cmd> {…}', [])` and need a host command/op.
- Screenshot paths for Playwright MCP may be root-restricted; keep them inside the allowed roots
  and use absolute paths under the repo for deliverable screenshots.

Evidence: task `task-mwj4da1o-lik5t8`, spike `scripts/designmap-render-spike/`, report
`docs/designmap/API-TESTS-RENDER.md`.
