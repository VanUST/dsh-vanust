---
id: TASK-305
kind: task
title: "Boundary: full make verify + make test after the plan/intake/panel batch"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:57:24.245Z
updatedAt: 2026-12-15T13:03:34.085Z
acceptance:
  - text: "`make verify` runs on the current tree and its exit code is quoted with the summary line (expect 16/16 checks; name any red check with its output)"
    done: false
  - text: "`make test` runs to the end (or stops at the first failure) and the exit code is quoted with the passed/total and quarantined counts (it was 210/210 earlier; the panel/analysis/project-state tasks since then must be included)"
    done: false
  - text: "read-only; no edits to product or tests; report SHORT: ≤15 lines: exit codes, totals, the failing step with its message if any; no restart :3080; commit nothing"
    done: false
boardId: task-mxophqsp-lqg0fn
nonScope: ["no code or test edits", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-INTAKE]
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree: `make verify` and `make test`, quote exit codes, totals and any failing step. Read-only. Short report.
