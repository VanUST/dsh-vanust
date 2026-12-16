---
id: TASK-194
kind: task
title: "Extraction S4: outline.mjs to 500 lines per file"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:21:03.413Z
updatedAt: 2026-12-14T12:23:29.082Z
acceptance:
  - text: "`plugins/outline/outline.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the outline suite passes and packaging is 25/25 after repacking; no behaviour, refusal text or export change; exports before/after compared"
    done: false
  - text: "new modules listed in `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8r4yd-oud112
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/outline/]
---

Second extraction pass, slot (d): split `plugins/outline/outline.mjs` (755 lines) into lib/ modules of at most 500 lines each, bodies verbatim, the entry importing and re-exporting the public names and no lib module importing back from the entry. Run the outline suite, add modules to `files`, repack and prove `check-portability` exits 0 and `check-boundaries` stays ok. Short report.
