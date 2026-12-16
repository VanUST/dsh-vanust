---
id: TASK-196
kind: task
title: "Extraction S6: rtk.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:23:45.585Z
updatedAt: 2026-12-14T12:36:22.303Z
acceptance:
  - text: "`plugins/rtk/rtk.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the rtk suite passes (or the touched proof scripts) and packaging is 25/25 after repacking; exports compared before/after; no behaviour, refusal text or schema change"
    done: false
  - text: "new modules listed in `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8uk7b-btp2c2
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5700518e-ab02-4377-92ae-63abedf76141
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/rtk/]
sessions:
  - sessionId: 5700518e-ab02-4377-92ae-63abedf76141
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:23:36.458Z
---

Second extraction pass, slot (f): split `plugins/rtk/rtk.mjs` (720 lines) into lib/ modules of at most 500 lines each, bodies verbatim, the entry importing and re-exporting the public names and no lib module importing back from the entry. Run the rtk suite, add modules to `files`, repack and prove `check-portability` exits 0 and `check-boundaries` stays ok. Short report.
