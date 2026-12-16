---
id: TASK-152
kind: task
title: "Extraction A2a: taskboard top-level helpers into eight modules"
status: done
revision: 7
createdAt: 2026-12-14T10:19:22.495Z
updatedAt: 2026-12-14T10:51:44.172Z
acceptance:
  - text: "`plugins/taskboard/taskboard.mjs` shrinks by the measured helper block and every new module is ≤350 lines, with before/after counts and module names quoted"
    done: false
  - text: "the moved helpers are the same code (only imports/exports changed), and the taskboard suite passes 129/129 with exit 0"
    done: false
  - text: "no closure state moved: `createService`, `apply` and the lock stay in this slot"
    done: false
  - text: "new modules are in `plugins/taskboard/package.json` `files` and `node scripts/check-portability.mjs` exits 0 after repacking"
    done: false
boardId: task-mxn4er1g-0cd56f
nonScope: ["createService, apply and any closure state — other slots", "no behaviour change, no refactor inside a helper"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/package.json]
---

Slot A2a of the taskboard extraction: move the TOP-LEVEL HELPER block (lines 143–1940 of `plugins/taskboard/taskboard.mjs`) into eight modules of at most 350 lines each — model, workspace, rules, timeline, transitions, disk, shell, maintenance — verbatim, changing only imports and exports. Do not touch `createService`, `apply`, the lock or any closure state: they are other slots (A2b–A2d). Then run the taskboard suite (expect 129/129), add the new modules to the package `files`, repack the taskboard and prove `check-portability` exits 0. Short report.
