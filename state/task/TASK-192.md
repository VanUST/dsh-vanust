---
id: TASK-192
kind: task
title: "Extraction S2: work-modes.mjs and proof-guard.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:17:32.314Z
updatedAt: 2026-12-14T12:23:12.064Z
acceptance:
  - text: "`plugins/work-modes/work-modes.mjs` (624) and `plugins/proof-guard/proof-guard.mjs` (625) and their new modules are ≤500 lines; before/after counts quoted"
    done: false
  - text: "both suites pass (proof-guard 14/14) and packaging is 25/25 after repacking; no behaviour, refusal text or export change"
    done: false
  - text: "no lib module imports back from its entry; new modules listed in `files`; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8mksl-bkx4to
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: dc894719-9f93-4264-99af-d1450b8cc738
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/work-modes/, plugins/proof-guard/]
sessions:
  - sessionId: dc894719-9f93-4264-99af-d1450b8cc738
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:17:23.830Z
---

Second extraction pass, slot (b): split `plugins/work-modes/work-modes.mjs` (624 lines) and `plugins/proof-guard/proof-guard.mjs` (625 lines) into modules of at most 500 lines each (lib/ or sibling), bodies verbatim, entry importing and re-exporting the public names, no lib module importing back from the entry. Run both suites (proof-guard expects 14/14), add new modules to `files`, repack both and prove `check-portability` exits 0. Short report.
