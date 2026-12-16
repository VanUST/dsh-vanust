---
id: TASK-154
kind: task
title: "Extraction A2c: service methods into five factory modules"
status: done
revision: 7
createdAt: 2026-12-14T10:24:05.175Z
updatedAt: 2026-12-14T10:51:41.723Z
acceptance:
  - text: "the service methods move into five named factory modules, each ≤500 lines, assembled once in `createService`; before/after counts and module names quoted"
    done: false
  - text: "the taskboard suite passes 129/129 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "public methods, tool schemas and refusal texts are unchanged; one lock, one store cache, no second timer"
    done: false
  - text: "moved bodies are the same code — only assembly and imports changed"
    done: false
boardId: task-mxn4kswf-an60u1
nonScope: ["apply (A2d)", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/package.json]
---

Slot A2c of the taskboard extraction: split the service methods that `createService` returns into five named factory modules — reads, writes, lifecycle, close and owner/apply — each at most 500 lines, assembled once inside `createService`. Public method names, tool schemas and refusal texts do not change; the single board lock, the store cache and the write order survive; `openFrame` stays private behind `frameOf`. Then run the taskboard suite (expect 129/129), add the modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
