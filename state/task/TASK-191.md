---
id: TASK-191
kind: task
title: "Extraction S1: notify-core.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:17:28.414Z
updatedAt: 2026-12-14T12:23:12.003Z
acceptance:
  - text: "`plugins/notify/notify-core.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the notify suite passes and packaging is 25/25 after repacking notify; no behaviour, refusal text or export change"
    done: false
  - text: "new modules are listed in the package `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8m4p1-ni08lt
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a64e9150-a5a7-454a-8ef6-e39912f4f3d4
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/notify/]
sessions:
  - sessionId: a64e9150-a5a7-454a-8ef6-e39912f4f3d4
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:00:13.001Z
---

Second extraction pass, slot (a): split `plugins/notify/notify-core.mjs` (764 lines) into lib/ modules of at most 500 lines each with bodies moved verbatim, the entry importing and re-exporting the public names and no lib module importing back from the entry. Run the notify suite, add modules to `files`, repack notify and prove `check-portability` exits 0. Short report.
