---
id: TASK-153
kind: task
title: "Extraction A2b: taskboard factories (storage, children, close, restore)"
status: done
revision: 7
createdAt: 2026-12-14T10:22:00.776Z
updatedAt: 2026-12-14T10:51:41.807Z
acceptance:
  - text: "the factory block moves out and `plugins/taskboard/taskboard.mjs` loses those lines, with before/after counts and new module names quoted"
    done: false
  - text: "the taskboard suite passes 129/129 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "the contract holds: each factory receives only the fields it reads, one board lock, one store cache, no second timer, `openFrame` not exported"
    done: false
  - text: "the moved code is the same code — only imports, exports and assembly lines changed"
    done: false
boardId: task-mxn4i24u-07oeox
nonScope: ["service methods (A2c), apply (A2d)", "no behaviour change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/package.json]
---

Slot A2b of the taskboard extraction: move the factory block out of `plugins/taskboard/taskboard.mjs` — `createStorage` (≈1944–2148), `createChildren` (≈2112–2463), `createCloseOps` (≈2252–2425), `createRestore` (≈2464–2644) — into named modules under `plugins/taskboard/lib/`, each at most 500 lines, assembled once inside `createService`. Each factory receives only the fields the architect's contract names for it; the single board lock, `mutate`, the store cache and the write order must survive, and `openFrame` is not exported. Then run the taskboard suite (expect 129/129), add the new modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
