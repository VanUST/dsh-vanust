---
id: TASK-197
kind: task
title: "Extraction S7: test-cases CLI and designmap page-view to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:24:46.494Z
updatedAt: 2026-12-14T12:36:22.367Z
acceptance:
  - text: "`plugins/test-cases/bin/cases.mjs` (507) and `plugins/designmap/client/page-view.jsx` (507) and their new modules are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the test-cases suite passes and the designmap client is REBUILT from source with its own build step (never hand-edited), the designmap suite passes, and packaging is 25/25 after repacking both"
    done: false
  - text: "no behaviour, refusal text, schema or export change; new modules listed in `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn8vwol-cy45sz
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: bcf31828-2e12-4f3e-845e-a76d6e7ee111
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/test-cases/bin/, plugins/designmap/client/]
sessions:
  - sessionId: bcf31828-2e12-4f3e-845e-a76d6e7ee111
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:24:39.260Z
---

Second extraction pass, slot (g): split `plugins/test-cases/bin/cases.mjs` (507 lines) and `plugins/designmap/client/page-view.jsx` (507 lines) into modules of at most 500 lines each (lib/ or sibling), bodies verbatim, entry importing and re-exporting the public names, no module importing back from the entry. For designmap, rebuild the client bundle with the package's own build script (do not hand-edit the bundle). Run the test-cases suite and the designmap suite, update `files`, repack both and prove `check-portability` exits 0. Short report.
