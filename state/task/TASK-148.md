---
id: TASK-148
kind: task
title: "Extraction A1 (mechanical): journal store and plan renderers"
status: done
revision: 5
createdAt: 2026-12-14T10:12:26.984Z
updatedAt: 2026-12-14T10:22:00.649Z
acceptance:
  - text: "`plugins/taskboard/lib/store.mjs` and `plugins/project-state/lib/views.mjs` are each ≤500 lines, with before/after counts quoted"
    done: false
  - text: "the taskboard and project-state suites pass (command + exit code) and packaging is green after repack"
    done: false
  - text: "the state that must stay with the factory stayed: cached, cursor, tip, confirmed, damage, cursorKnown, unverified, verifiedSeen, and the snapshot/append stay with `createStore`; the plan rows still come from one calculation"
    done: false
boardId: task-mxn45xkp-su6heo
nonScope: ["taskboard.mjs, core.mjs — need the factory shape (separate slots)", "no behaviour change"]
owner:
  kind: agent
  label: BACKEND
  sessionId: c2300e44-942f-4aa5-b68e-cd3e723e7717
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [plugins/taskboard/lib/store.mjs, plugins/project-state/lib/views.mjs]
sessions:
  - sessionId: c2300e44-942f-4aa5-b68e-cd3e723e7717
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T10:07:40.542Z
---

Mechanical extraction slot A1: shrink `plugins/taskboard/lib/store.mjs` (626 lines) and `plugins/project-state/lib/views.mjs` (1 359) to at most 500 lines each, following the architect's contract exactly. In the journal store, the tail read, the snapshot-covered check and the torn-line handling move out; `cached`, `cursor`, `tip`, `confirmed`, `damage`, `cursorKnown`, `unverified`, `verifiedSeen` stay with `createStore`, and a partial last line is never applied while a damaged record or a broken chain forbids appending. In the views, the renderers move; `model` and the previous `options` fields stay, and JSON, Markdown and YAML keep taking their plan rows from one calculation. Then run the taskboard and project-state suites, repack, and quote commands with exit codes. Short report.
