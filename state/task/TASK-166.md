---
id: TASK-166
kind: task
title: "Extraction O2a: orchestrator reviewTool, task_wait, handlers, config"
status: done
revision: 6
createdAt: 2026-12-14T10:56:44.816Z
updatedAt: 2026-12-14T11:07:08.310Z
acceptance:
  - text: "the `reviewTool`, `task_wait` registration, event handlers and config move into named modules ≤500 lines, with before/after counts quoted"
    done: false
  - text: "the orchestrator suite passes (only the known architect-consult-gate fixture red may remain) and packaging is 25/25 after repacking"
    done: false
  - text: "`delegate_task` stays in orchestrator.mjs in this slot; tool schemas, `ROOT_POLICY` and `CHILD_POLICY` unchanged; source-scanning assertions on moved texts become imports (R-LEAN AC-1), nothing deleted"
    done: false
  - text: "new modules are listed in the package `files`"
    done: false
boardId: task-mxn5qs39-zpme4c
nonScope: ["delegate_task schema and execute — O2b", "panel, other plugins"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/package.json, plugins/orchestrator/test/]
---

Extraction slot O2a of the orchestrator: move `reviewTool` (≈1016–1083), the `task_wait` registration, the `session/event` and `agent/created` handlers and the plugin config (≈290 lines total) out of `plugins/orchestrator/orchestrator.mjs` into named modules of at most 500 lines each, verbatim. `delegate_task` stays in the entry file for O2b. Tool schemas, `ROOT_POLICY` and `CHILD_POLICY` do not change; source-scanning tests on moved texts become imports, assertions kept. Then run the orchestrator suite, add new modules to `files`, repack and prove `check-portability` exits 0. Short report.
