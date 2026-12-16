---
id: TASK-203
kind: task
title: "Extraction S12: check-documentation and parse-plan to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:35:31.547Z
updatedAt: 2026-12-14T12:45:09.321Z
acceptance:
  - text: "`scripts/check-documentation.mjs` (640) and `scripts/parse-plan.mjs` (508) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the documentation check's verdict and the plan parser's output are identical before/after on the current tree; the relevant tests pass; `check-portability` exits 0"
    done: false
  - text: "moved bodies verbatim; new modules are shipped (covered by portability); no module imports an entry back; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn99psy-yyc8h6
nonScope: ["other scripts, plugins, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 2d081791-e2d8-4b78-8ca3-a9dc9c51d75c
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/check-documentation.mjs, scripts/parse-plan.mjs, scripts/lib/documentation/, scripts/lib/plan/]
sessions:
  - sessionId: 2d081791-e2d8-4b78-8ca3-a9dc9c51d75c
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:35:23.696Z
---

Second extraction pass, slot (l): split `scripts/check-documentation.mjs` (640 lines) and `scripts/parse-plan.mjs` (508 lines) into modules of at most 500 lines each under `scripts/lib/documentation/` and `scripts/lib/plan/`, bodies verbatim, the entries keeping the CLI and importing them and no module importing an entry back. Prove the documentation check's verdict and exit code and the plan parser's output are identical before and after, the touched tests pass, and `check-portability` exits 0. Short report.
