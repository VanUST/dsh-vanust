---
id: TASK-137
kind: task
title: "Re-run the task_wait acceptance case on the current tree"
status: done
revision: 6
createdAt: 2026-12-14T09:37:45.733Z
updatedAt: 2026-12-14T09:56:30.863Z
acceptance:
  - text: "a fresh green run of the case `task-wait-wakes-on-a-neighbour-task-s-change-and-still-retur` exists against the current tree (recorded via case_run, runId returned)"
    done: false
  - text: "`case_gate` for TASK-131 board id task-mxn215sa-tm896c has no blockers with the fresh run"
    done: false
  - text: "the return names the runId and the case status"
    done: false
boardId: task-mxn2x8qf-8rx7eq
nonScope: ["no new case", "no product edits", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-WAIT]
role: TESTER
scope: [docs/cases/]
---

Re-measure the existing acceptance case `task-wait-wakes-on-a-neighbour-task-s-change-and-still-retur` against the current tree: the recorded green `mxn28jvz-d7ufk-1` measures bytes that changed before the close (Block B edited plugins/orchestrator, taskboard, analysis after that run), and `task_close` refused with `evidence_drift`. Run the case's stored command on the workspace tree with `case_run` (green), read `case_get` for the revision you need, return the new runId, the case status and whether `case_gate` for task-mxn215sa-tm896c is clear with it. Do not change the case's expected result; if the fresh run fails, report it.
