---
id: TASK-151
kind: task
title: "Extraction A2: taskboard.mjs to 500 lines via the factory contract"
status: done
revision: 6
createdAt: 2026-12-14T10:17:08.089Z
updatedAt: 2026-12-14T10:22:00.848Z
acceptance:
  - text: "`plugins/taskboard/taskboard.mjs` is ≤500 lines, with before/after counts and the new module names quoted"
    done: false
  - text: "the taskboard suite passes (command + exit code) and `node scripts/check-portability.mjs` exits 0 after repacking the taskboard (add every new module to the package `files`)"
    done: false
  - text: "the write order is unchanged and quoted as evidence: read and mutate under the lock → journal event → snapshot → export → cache → panel projection; `writeBoard` still exports before the snapshot; a close still writes the requirement evidence before `done`"
    done: false
  - text: "no new second lock, no second cache, no second timer, `openFrame` is not exported, and no module only forwards"
    done: false
boardId: task-mxn4by70-565fah
nonScope: ["analysis, test-cases, orchestrator, panel, core.mjs — other slots", "no behaviour change, no new feature, no test edits beyond a binding to a moved file"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/package.json]
---

Extraction slot A2: split `plugins/taskboard/taskboard.mjs` (5 282 lines) into modules of at most 500 lines each, using the architect's factory contract, and nothing else. Order: row shapes and scope check → disk and lock → restore and child sessions → create and edit → close and batch → mirrors, tools and the owner command. Each factory receives only the fields the contract names, is assembled once at `createService` or `apply`, and does the work instead of forwarding. The single board lock, `mutate`, the write order and the evidence-before-`done` rule must survive; `openFrame` is not exported; no second lock, cache or timer appears. Then run the taskboard suite, add every new module to the package `files`, repack the taskboard and prove `check-portability` exits 0. Short report.
