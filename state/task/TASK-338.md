---
id: TASK-338
kind: task
title: "Boundary after the panel/state-feed/legacy batch: make verify + make test"
status: cancelled
revision: 7
createdAt: 2026-12-15T15:04:56.151Z
updatedAt: 2026-12-15T15:36:50.051Z
acceptance:
  - text: "`make verify` runs on the current tree to the end and its exit code is quoted with the summary (expect all checks green: schema-lint 0 red, check-inline-docs baseline, check-portability 25/25, check-file-size, check-documentation)"
    done: false
  - text: "`make test` runs and its exit code is quoted with passed/total and quarantined counts; if a step fails, name the failing step, its message and whether it is related to the recent changes (papers/state-feed/orchestrator/analysis/panel/legacy fixes)"
    done: false
  - text: "read-only: no edits; never touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxou0ve2-2wx20n
chore: true
choreReason: "Boundary run after the recent batch (panel 0.1.145, state-feed 0.1.35, orchestrator 0.149, analysis 0.90, papers 0.1.9, docs updates, legacy fixes) before deploying the profile."
nonScope: ["no code/test edits", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UXFEEDBACK]
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree — `make verify` and `make test` — after the recent batch (panel 0.1.145, state-feed 0.1.35, orchestrator 0.149, analysis 0.90, papers 0.1.9, docs, legacy fixes), quote exit codes, totals and any failing step with its message. Read-only. Short report.
