---
id: TASK-233
kind: task
title: "Block 3 seat C: compact task_update, close by reference, no case_run in root (3.1, 3.2)"
status: cancelled
revision: 5
createdAt: 2026-12-14T14:12:41.180Z
updatedAt: 2026-12-14T14:30:51.128Z
acceptance:
  - text: "3.1: `task_update` in the batch/tool path answers with the same compact payload the batch path already uses (row summary without the whole baseline) — bytes before and after measured for the same edit and quoted (B-12)"
    done: false
  - text: "3.2: the orchestrator closes a task by reference to the tester's measured run ids (no `case_run` tool in the root tool scope — remove it from the orchestrator allow list where the profile grants it, citing the entry) and the taskboard accepts the run references from the case library; refusal text unchanged for wrong references"
    done: false
  - text: "taskboard suite 129/129, orchestrator suite 114/115 known fixture, check-prompt-budget and check-preset-configs exit 0 (if the profile changed), check-portability 25/25 after repacking taskboard (and test-cases lib if touched), check-file-size exit 0; quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxncqlse-g3ygbb
nonScope: ["3.3 one session per batch (needs 1.4 baseline and 2.4 batches) — deferred", "no analysis or orchestrator-lib change (seat A)", "no parser change (seat B)", "no panel or test-cases client change (UX-4)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8f0f827d-49b5-4cfa-a945-612143c319ca
preset: backend
reqIds: [R-CLOSE]
role: BACKEND
scope: [plugins/taskboard/, profile/cordis.patch.yml, plugins/test-cases/lib/, plugins/taskboard/package.json]
sessions:
  - sessionId: 8f0f827d-49b5-4cfa-a945-612143c319ca
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T14:12:29.838Z
---

Block 3 seat C — 3.1 compact `task_update` and 3.2 close by reference: make `task_update` in `plugins/taskboard` answer with the compact payload the batch path already uses (measure bytes before and after for the same edit, B-12), and make the orchestrator close by reference to the tester's measured run ids while `case_run` is no longer in the root tool scope (remove it from the orchestrator allow list in `profile/cordis.patch.yml` if present, E-W5); the taskboard accepts the run references from the case library with its refusal text unchanged. Scope: plugins/taskboard/, profile/cordis.patch.yml (allow list only), plugins/test-cases/lib/ (not client.js). Respect the size ratchet; run the taskboard suite (129/129), orchestrator suite (114/115 known fixture), check-prompt-budget, check-preset-configs and check-portability after repacking. Short report.
