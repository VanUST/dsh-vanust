---
id: TASK-364
kind: task
title: "Boundary after yesterday's batch: make verify + make test"
status: cancelled
revision: 5
createdAt: 2026-12-16T08:20:35.160Z
updatedAt: 2026-12-16T08:36:23.070Z
acceptance:
  - text: "`make verify` runs on the current tree to the end; exit code quoted with summary (expect: check-portability 25/25, check-file-size exit 0, check-inline-docs baseline 0 stale 0, check-chain 59 pass 0 frozen, check-documentation, schema-lint 0 red, lint-case-surfaces 38 cases)"
    done: false
  - text: "`make test` runs and its exit code is quoted with passed/total and quarantined counts; if a step fails, name the step, its message, and whether it relates to the recent changes (chain headers, Z3 scope budget, docs, repair script, compaction profile)"
    done: false
  - text: "read-only: no edits; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpv18me-420mn9
chore: true
choreReason: "Fresh boundary measurement after yesterday's batch (chain header rollout, inline-doc unfreeze, Z3 scope budget S1/S2/S3, repair script, docs, compaction profile edit) before deploying."
nonScope: ["no code/test edits", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: full boundary make verify and make test on the current tree"]
---

Run the full boundary on the current tree — `make verify` and `make test` — after yesterday's batch (chain header rollout, inline-doc unfreeze, Z3 scope budget S1/S2/S3, data repair script, docs, compaction profile edit), quote exit codes, totals and any failing step with its message. Read-only. Short report.
