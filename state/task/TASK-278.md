---
id: TASK-278
kind: task
title: "R-LIFECYCLE: task goes to review only after the worker declared and returned a message"
status: cancelled
revision: 5
createdAt: 2026-12-15T10:43:20.015Z
updatedAt: 2026-12-15T11:02:41.114Z
acceptance:
  - text: "the task moves to `review` only when the child finished normally AND declared completion with a returned message (the harness `subagent/end` info carries a final assistant message — read the shape from the harness/checkout or existing events; empty/absent message = not finished); otherwise the task stays `active`"
    done: false
  - text: "a child stopped by hand (`interrupted` / `aborted` / `cancelled` stop reasons) puts the task back to `active` (not `review`, not `blocked`); a hard failure (error/timeout/failed) keeps the existing `blocked` path — name the exact reason list in the report"
    done: false
  - text: "the load-time reconcile sweep (`maintenance.reconcileTasks`) never moves an active task whose child vanished or settled without a recorded completion message to `review`: the row stays `active`; failures keep their existing handling; the child row records what was observed (message absent vs finished) so a later reader can tell"
    done: false
  - text: "existing tests that asserted the old rule are updated to the owner's rule (name each), and probes cover: normal end with message → review; normal end without message → active; manual interrupt → active; vanished after reload → active; failure → blocked; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` exit 0 after repack; affected suites green; quote commands and exit codes; report SHORT: ≤18 lines"
    done: false
boardId: task-mxokowy4-1vlzz4
nonScope: ["no edits in plugins/project-state-panel/ (TASK-271) or plugins/state-feed/ (other task)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8a684cd8-1bfe-441b-b178-84edd7016ac9
preset: backend
reqIds: [R-LIFECYCLE]
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/lib/child-wait.mjs]
sessions:
  - sessionId: 8a684cd8-1bfe-441b-b178-84edd7016ac9
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T09:56:55.566Z
---

Fix the task lifecycle rule (owner's R-LIFECYCLE): a task is considered finished (moves to `review`) only when the worker declared completion and returned a message; a child stopped by hand (interrupt) or a child found vanished/settled without a completion message after a harness reload leaves the task `active`, not `review`; hard failures keep their existing blocked behaviour. Update the taskboard lifecycle (`childEnded`) and the load-time reconcile sweep (`reconcileTasks`) and the tests that assert the old rule; add probes for each end kind. Quote commands and exit codes. Short report.
