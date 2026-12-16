---
id: TASK-144
kind: task
title: "Extraction row A: taskboard and project-state to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:07:30.359Z
updatedAt: 2026-12-16T10:55:25.812Z
acceptance:
  - text: "every file in the row is ≤500 lines, with the before/after line counts quoted per file"
    done: false
  - text: "the plugin's own test suite passes after the move (command + exit code), and `node scripts/check-portability.mjs` exits 0 after repacking the touched plugins"
    done: false
  - text: "no new module only forwards: each extracted module owns a check, an operation or a screen it can own alone"
    done: false
  - text: "no data format, write order, acceptance condition or refusal text changed; error handling and validation moved intact"
    done: false
boardId: task-mxn3zfvh-8727oq
nonScope: ["analysis, orchestrator, test-cases, panel, scripts — other rows", "no behaviour change, no new feature, no test edits beyond a binding to a moved file", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a0e50417-0ce1-44d2-86bf-d50222c95b2c
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [plugins/taskboard/, plugins/project-state/]
sessions:
  - sessionId: a0e50417-0ce1-44d2-86bf-d50222c95b2c
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T08:51:32.942Z
---

Execute extraction row A of PLAN ADDITION 9, following the seams the architect already named in TASK-143's note. Split `plugins/taskboard/taskboard.mjs` (5 282 lines), `plugins/taskboard/lib/store.mjs` (626), `plugins/project-state/lib/core.mjs` (1 487) and `plugins/project-state/lib/views.mjs` (1 359) so that every resulting source file is at most 500 lines. Move whole units — a check, an operation, a resource — so each extracted module owns something; the old entry points keep the service build, the tool registration and every exported name. Behaviour must not change: closing keeps its checks and its single write under the lock, the state service stays the single writer, and the plan renderers keep taking rows from one calculation. Then run both plugin suites and repack what you touched, quoting commands and exit codes. Keep the report short.
