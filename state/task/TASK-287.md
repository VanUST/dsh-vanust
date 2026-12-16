---
id: TASK-287
kind: task
title: "A5/A6 / ARCH-BRIEF-1: scope-derived rule excerpt in the delegation brief"
status: cancelled
revision: 5
createdAt: 2026-12-15T11:57:18.060Z
updatedAt: 2026-12-15T12:19:34.672Z
acceptance:
  - text: "the delegation brief carries a rule excerpt built from the task's own scope paths: one §7 line plus an optional section up to 1200 UTF-8 bytes, derived from scope by path not copied into prompts; equal scopes produce identical bytes"
    done: false
  - text: "when space is short the excerpt is dropped first (not the contract), and an overlong contract still fails brief_too_long; no duplicate rule copies in prompts"
    done: false
  - text: "probes cover equal-scope identical bytes, excerpt dropped first, brief_too_long preserved, and a brief that fits still contains the excerpt; brief tests pass, gates green; quote commands and exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxoncf4k-gtb01i
nonScope: ["no edits outside the brief composer and delegation-brief plugin", "no change to the rule table or docs", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: ea5b85a0-774e-44dc-b58a-34f6e929cd23
preset: backend
reqIds: [R-BRIEFCTX]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-brief.mjs, plugins/delegation-brief/]
sessions:
  - sessionId: ea5b85a0-774e-44dc-b58a-34f6e929cd23
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T11:57:09.401Z
---

Implement the delegation-brief rule excerpt (A5/A6, ARCH-BRIEF-1 in the TASK-274 note): one §7 line plus an optional section up to 1200 UTF-8 bytes derived from the task's scope paths (equal scope → identical bytes), no copies in prompts; when space is short the excerpt is dropped first and an overlong contract still gives brief_too_long. Probes and brief tests, keep files ≤500, repack changed plugins, quote commands and exit codes. Short report.
