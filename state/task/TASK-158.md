---
id: TASK-158
kind: task
title: "Analysis S2: split the store.mjs service closure into factory modules"
status: done
revision: 6
createdAt: 2026-12-14T10:38:04.208Z
updatedAt: 2026-12-14T10:51:38.943Z
acceptance:
  - text: "the service factories move out of `store.mjs` into named modules ≤500 lines, assembled once, with before/after counts and module names quoted"
    done: false
  - text: "the analysis suite passes (command + exit code) and packaging is 25/25 after repacking"
    done: false
  - text: "one mask for schema and write survives, the evidence/close path order does not change, and no module only forwards"
    done: false
  - text: "moved bodies are the same code — only imports, exports and assembly changed"
    done: false
boardId: task-mxn52rs9-ww1dst
nonScope: ["analysis.mjs, test-cases, orchestrator, panel — other slots", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/lib/, plugins/analysis/package.json]
---

Analysis slot S2: split the service closure of `plugins/analysis/store.mjs` (3 554 lines) into named factory modules of at most 500 lines each, assembled once in `createService` — the same pattern that took taskboard from 5 282 to 248 lines. Move whole families: the service read/write paths, merge and expected-revision writes and owner actions, impacts and links, evidence admission and close refusals. Each factory receives only the fields it reads; the single write mask stays one definition; evidence admission and the close order do not change; no module may only forward. Then run the analysis suite (expect 74/74), add new modules to `files`, repack and prove `check-portability` exits 0. Short report.
