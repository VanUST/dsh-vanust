---
id: TASK-263
kind: task
title: "PLAN 1.4: compute the batching baseline metrics in session analysis and measure"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:37:23.205Z
updatedAt: 2026-12-14T16:49:31.885Z
acceptance:
  - text: "`make session-analysis` runs to completion and the two 1.4 metrics come out of the script itself: (a) tool calls per completed requirement, (b) share of the orchestrator's context spent on tool results rather than on work; each number is printed in the JSON/output with the definition it was computed by (named in the script or report) and the corpus scope (sessions, steps, completions)"
    done: false
  - text: "the definitions are honest and documented in one place: state what counts as a completed requirement (from the analysis record/board evidence) and how the tool-result share is derived from the corpus records; no estimated numbers"
    done: false
  - text: "existing session-analysis output fields stay intact (schema-compatible); tests for the new computation added and passing; `check-file-size` exit 0; `check-portability` exit 0; quote the command, the two numbers, corpus scope and exit codes; report SHORT: ≤18 lines"
    done: false
boardId: task-mxnhwr76-liis8j
nonScope: ["no change to the agent/tool behaviour or the orchestration policy", "no edits to state/ or the analysis record", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PLAN]
role: BACKEND
scope: [scripts/session/, scripts/lib/session/, Makefile]
---

PLAN item 1.4: extend the session analysis to compute the two batching baseline metrics — (a) tool calls per completed requirement, (b) the share of the orchestrator's context spent on tool results rather than on work — joining the session corpus with the requirements/board evidence, then run `make session-analysis` and quote the two numbers, their definitions, the corpus scope and the exit codes. Do not substitute the nearest existing fields (effort.toolCallsPerTopSession, recovery.meanResultBytes) for the real metrics; name definitions documented in one place; keep existing output fields and tests green; file ceiling and portability hold. Short report.
