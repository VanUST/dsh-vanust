---
id: TASK-155
kind: task
title: "Extraction A2d: apply into modules, taskboard.mjs under 500"
status: done
revision: 7
createdAt: 2026-12-14T10:27:49.479Z
updatedAt: 2026-12-14T10:51:41.643Z
acceptance:
  - text: "`plugins/taskboard/taskboard.mjs` is ≤500 lines after the move, with before/after counts and the new module names quoted"
    done: false
  - text: "the taskboard suite passes 129/129 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "tool registrations, schemas, the owner command text and the mirror queue keys are unchanged; `apply` still registers and publishes"
    done: false
  - text: "moved bodies are the same code — only imports and assembly changed"
    done: false
boardId: task-mxn4plwm-3a2hbv
nonScope: ["no behaviour change, no new feature", "no other plugin"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/package.json]
---

Final taskboard slot A2d: split `apply` out of `plugins/taskboard/taskboard.mjs` (1 331 lines) into named modules — runtime, state/classify, tools and the owner command — so the entry file ends at or under 500 lines and only assembles and registers. Tool schemas, the command text and the registration stay byte-identical; the mirror queue keys and the flush order (tasks mirror, then analysis mirror, then projections unless `views:false`) do not change; the tool definitions receive the assembled `service` plus the previous `rootOf`, `workspaceScope` and `out`. Then run the taskboard suite (expect 129/129), add the modules to `files`, repack and prove `check-portability` exits 0. Short report.
