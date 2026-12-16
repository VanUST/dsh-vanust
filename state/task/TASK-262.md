---
id: TASK-262
kind: task
title: "PLAN 1.4: measure the batching baseline (tool calls per requirement, tool-result share of context)"
status: cancelled
revision: 5
createdAt: 2026-12-14T16:35:23.483Z
updatedAt: 2026-12-14T16:37:06.167Z
acceptance:
  - text: "`make session-analysis` (or `node scripts/session/analyse-corpus.mjs` as the Makefile invokes it) runs on the session corpus and produces the two 1.4 metrics: tool calls per completed requirement, and the share of the orchestrator's context spent on tool results rather than on work; quote the command, the output (the numbers), and the exit code, and name the corpus scope (which sessions, how many completions) so the number is reproducible"
    done: false
  - text: "if the corpus lacks a metric or the script fails, say exactly what is missing with the error line; do not estimate, do not invent a number"
    done: false
  - text: "one number per metric, taken before any further change (PLAN 1.4); record it in the report (and in the task note if the taskboard is available); report SHORT: ≤15 lines; read-only, no edits"
    done: false
boardId: task-mxnhu6w2-u56fak
chore: true
choreReason: "PLAN item 1.4 (batching baseline): the measurement must exist before item 3.3 (one session per declared batch) can be evaluated; read-only measurement, implements no requirement."
nonScope: ["no edits, no code changes, no new files under the repo", "no restart, no commit"]
owner:
  kind: agent
  label: RESEARCH
  sessionId: 6b8fe27f-c35a-489e-ad9b-53b7db6cc7db
preset: research
role: RESEARCH
scope: ["PLAN 1.4 batching baseline measurement: read-only"]
sessions:
  - sessionId: 6b8fe27f-c35a-489e-ad9b-53b7db6cc7db
    label: RESEARCH
    role: RESEARCH
    status: sleeping
    createdAt: 2026-12-14T16:35:15.933Z
---

PLAN item 1.4: measure the batching baseline from the session corpus — tool calls per completed requirement, and the share of the orchestrator's context spent on tool results rather than on work (`make session-analysis` or the script the Makefile invokes). Quote the command, the output with one number per metric, the corpus scope (sessions, completions) and the exit code. If a metric cannot be computed, say why with the exact error line. Read-only; no edits. Short report.
