---
id: TASK-378
kind: task
title: "Boundary after P3/P5 wave: make verify + make test"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:51:43.081Z
updatedAt: 2026-12-16T09:01:06.469Z
acceptance:
  - text: "`make verify` runs on the current tree; exit code quoted with summary (expect all green: check-boundaries, check-portability 25/25, check-file-size, check-inline-docs baseline 0, check-chain 60, check-documentation ok, schema-lint 0 red, lint-case-surfaces 40 cases, check-drift named — installed ahead of :3080 by taskboard 0.154/analysis 0.93 packing is expected drift, say exactly what check-drift reports)"
    done: false
  - text: "`make test` runs to the end; exit code quoted with passed/total and quarantined counts; the two new drivers tests/cases/plan-item-crud.test.mjs and tests/cases/answer-intake.test.mjs are included and pass; any failing step named with its message and classified relation to this week's changes (P5a intake draft:false, analysis tests additions, docs GUIDE/TERMINOLOGY, PLAN.md)"
    done: false
  - text: "read-only: no edits; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpw5iad-nz8aes
chore: true
choreReason: "Boundary after the P3/P5 wave (P5a analysis 0.93 intake draft:false + fixture test, P5b docs GUIDE/TERMINOLOGY, TEST-037/038 drivers, PLAN.md P6) before applying analysis 0.93."
nonScope: ["no code/test edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree — `make verify` and `make test` — after the P3/P5 wave (analysis intake draft:false + fixture, docs GUIDE/TERMINOLOGY, TEST-037/038 drivers, PLAN.md), quote exit codes, totals and any failing step. Read-only. Short report.
