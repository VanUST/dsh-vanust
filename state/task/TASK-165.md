---
id: TASK-165
kind: task
title: "Extraction O2: orchestrator apply, delegate_task and task_wait into modules"
status: done
revision: 6
createdAt: 2026-12-14T10:55:28.679Z
updatedAt: 2026-12-14T11:07:11.181Z
acceptance:
  - text: "`plugins/orchestrator/orchestrator.mjs` is ≤500 lines and every new module ≤500, with before/after counts and module names quoted"
    done: false
  - text: "the orchestrator suite passes 114/115 or better (the known architect-consult-gate fixture red may remain) and packaging is 25/25 after repacking"
    done: false
  - text: "source-reading assertions on `apply` become behavioural imports without losing their meaning; tool schemas, prompt texts (`ROOT_POLICY`, `CHILD_POLICY`) and registration stay identical"
    done: false
  - text: "no behaviour change in delegation, review, or `task_wait`"
    done: false
boardId: task-mxn5p4fe-t9p5il
nonScope: ["panel, other plugins", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/package.json, plugins/orchestrator/test/]
---

Extraction slot O2: split the remaining `plugins/orchestrator/orchestrator.mjs` (1 258 lines) — `apply` with `delegate_task`, `delegate_review`, `task_wait` and their helpers — into named modules of at most 500 lines each so the entry file ends at or under 500 lines and only wires the plugin, the service build and the tool/command registration. Bodies move verbatim; tool schemas, `ROOT_POLICY`, `CHILD_POLICY`, and the behaviour of delegation, review and wait stay identical; where a test read the source text for an `apply` text, replace it with an import of the exported constant or function (R-LEAN AC-1), keeping the assertion. Then run the orchestrator suite, add new modules to `files`, repack and prove `check-portability` exits 0. Short report.
