---
id: TASK-343
kind: task
title: "Boundary after P1/P2 + state-feed fix: make verify + make test"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:17:04.875Z
updatedAt: 2026-12-16T08:20:34.652Z
acceptance:
  - text: "`make verify` runs on the current tree and its exit code is quoted with the summary (expect all green: check-portability 25/25, check-file-size, check-inline-docs, check-documentation, schema-lint 0 red, lint-case-surfaces)"
    done: false
  - text: "`make test` runs to the end (or stops at the first failure) and its exit code is quoted with passed/total and quarantined counts; specifically tests/b2/drift.test.mjs now passes (one readiness listener); if another step fails, name the step, its message and whether it relates to the recent changes (P1 plan projection v2, P2 panel 0.1.147, state-feed 0.1.37)"
    done: false
  - text: "read-only: no edits; never touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxouhcx8-270yod
chore: true
choreReason: "Boundary run after P1/P2 (plan projection v2 + chronology panel) and the state-feed one-listener fix, before deploying the profile."
nonScope: ["no code/test edits", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-PLANVIEW]
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree — `make verify` and `make test` — after P1 (plan projection v2, project-state 0.1.70), P2 (panel 0.1.147) and the state-feed one-readiness-listener fix (0.1.37), quote exit codes, totals and any failing step. Read-only. Short report.
