---
id: TASK-163
kind: task
title: "Extraction O1: orchestrator top-level helpers"
status: done
revision: 6
createdAt: 2026-12-14T10:52:41.639Z
updatedAt: 2026-12-14T11:07:17.692Z
acceptance:
  - text: "the top-level helper block of `plugins/orchestrator/orchestrator.mjs` moves into named modules ≤500 lines verbatim; before/after counts quoted"
    done: false
  - text: "the orchestrator suite passes (command + exit code; the known `architect-consult-gate` fixture red may remain) and packaging is 25/25 after repacking"
    done: false
  - text: "do NOT touch `apply`, `delegate_task`, `task_wait`, or any closure state in this slot"
    done: false
  - text: "new modules are listed in the package `files`"
    done: false
boardId: task-mxn5lkam-urhz6u
nonScope: ["panel, other plugins — other slots", "no behaviour change, no new feature, no test edits"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/package.json]
---

Extraction slot O1 of the orchestrator: move the TOP-LEVEL helper block of `plugins/orchestrator/orchestrator.mjs` (2 486 lines) — role catalog and policies, brief and scope overlap, route choice, delegation admission helpers — into named modules of at most 500 lines each, verbatim, changing only imports and exports. Do not touch `apply`, `delegate_task`, `task_wait` or any closure state. If the block cannot be moved safely in this slot, stop without edits and return the measured sub-slot map. Then run the orchestrator suite (expect only the known `architect-consult-gate` fixture red, if any), add new modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
