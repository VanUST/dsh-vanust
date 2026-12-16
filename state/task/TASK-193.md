---
id: TASK-193
kind: task
title: "Extraction S3: tool-families.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:19:47.507Z
updatedAt: 2026-12-14T12:36:21.588Z
acceptance:
  - text: "`plugins/tool-families/tool-families.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the tool-families suite and `node scripts/tool-families-proof.mjs` pass (121/121 expected) and packaging is 25/25 after repacking; no behaviour, refusal text, schema or export change"
    done: false
  - text: "new modules listed in `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8piij-8ozwmw
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 6786825e-1bcd-47e7-a233-7966543c52da
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/tool-families/]
sessions:
  - sessionId: 6786825e-1bcd-47e7-a233-7966543c52da
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:19:40.675Z
---

Second extraction pass, slot (c): split `plugins/tool-families/tool-families.mjs` (764 lines) into lib/ modules of at most 500 lines each, bodies verbatim, the entry importing and re-exporting the public names and no lib module importing back from the entry. Run the tool-families suite and `scripts/tool-families-proof.mjs`, add modules to `files`, repack and prove `check-portability` exits 0. Short report.
