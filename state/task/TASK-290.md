---
id: TASK-290
kind: task
title: "PLAN 3.3: re-measure the 1.4 batching baseline after the batch practice"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:58:09.381Z
updatedAt: 2026-12-15T12:57:25.145Z
acceptance:
  - text: "`make session-analysis` runs on the current corpus and the two 3.3 metrics are quoted with the corpus scope (sessions, steps, completed requirements) and exit code"
    done: false
  - text: "the numbers are compared against the 1.4 baseline (853.5 tool calls per completed requirement; 0.2625 tool-result share of context chars; 143 sessions, 32 244 steps, 2 completions at baseline) and the wall-clock duration is reported if the analysis records it; say plainly whether tool calls per requirement and duration went down, stayed, or cannot be compared by the same rule (state which definition shifted if the corpus rule changed)"
    done: false
  - text: "read-only for the product; report SHORT: ≤12 lines with the table baseline → now"
    done: false
boardId: task-mxondj6t-val78y
nonScope: ["no code edits, no policy change", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-PLAN]
role: TESTER
scope: ["measurement: PLAN 3.3 re-run of session analysis"]
---

PLAN item 3.3 measurement: re-run `make session-analysis` and compare the batching metrics against the 1.4 baseline (853.5 tool calls per completed requirement; 0.2625 tool-result share of context chars; 143 sessions, 32 244 steps, 2 completions), report the corpus scope, the metrics and what the comparison says (including wall-clock if recorded). Read-only; short report.
