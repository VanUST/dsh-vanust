---
id: TASK-369
kind: task
title: "Boundary rerun after two fixes: make verify + make test"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:36:22.162Z
updatedAt: 2026-12-16T08:43:12.090Z
acceptance:
  - text: "`make verify` runs on the current tree to the end; exit code quoted with summary (expect all green: check-boundaries, check-portability 25/25, check-file-size, check-inline-docs baseline 0, check-chain 60 modules, check-documentation, schema-lint 0 red, lint-case-surfaces 38 cases)"
    done: false
  - text: "`make test` runs to the end; exit code quoted with passed/total and quarantined counts; scripts/context-bounds-proof.mjs passes inside the run (step was 212/231 yesterday); if another step fails, name it with its message and classify relation to recent changes (repair relocation, context-bounds proof, R-COMPACT profile)"
    done: false
  - text: "read-only: no edits; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpvlvvs-xkkmqh
chore: true
choreReason: "Fresh boundary after the two red findings were fixed (repair command moved into taskboard owner; context-bounds-proof updated for R-COMPACT) before applying taskboard 0.154."
nonScope: ["no code/test edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree — `make verify` and `make test` — after the two fixes (repair command inside taskboard owner; context-bounds-proof matching R-COMPACT), quote exit codes, totals and any failing step. Read-only. Short report.
