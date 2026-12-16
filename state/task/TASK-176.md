---
id: TASK-176
kind: task
title: "Fix the two reds: stale-build measurement (B-30) and the viewport test fixture (B-23)"
status: cancelled
revision: 5
createdAt: 2026-12-14T11:13:02.921Z
updatedAt: 2026-12-14T12:10:47.326Z
acceptance:
  - text: "B-30: `context-budget` and `context-bounds-proof` measure the CURRENT build — a session started before the applied build is named and not graded; \"no session yet\" is reported as no data, not as out-of-budget; the architect row no longer grades the 2026-12-10 session; proof by running both"
    done: false
  - text: "B-23: `plugins/designmap/test/viewport.test.mjs` no longer reads the absent `designmap/pages/workflow.excalidraw`; it builds its own fixture page in a temp directory and keeps the stored-viewport/fit assertion"
    done: false
  - text: "`node --test plugins/designmap/test/*.test.mjs` exits 0 and `context-budget` reports honestly"
    done: false
  - text: "no behaviour change in the product beyond these two checks"
    done: false
boardId: task-mxn6bp4m-d578ft
nonScope: ["no extraction, no second pass on >500 files", "no budget changes, no restart"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8a76fa04-73ce-488f-82fe-b10514b1d231
preset: backend
reqIds: [R-LEAN]
role: BACKEND
scope: [scripts/context-budget.mjs, scripts/context-bounds-proof.mjs, scripts/lib/, plugins/designmap/test/viewport.test.mjs]
sessions:
  - sessionId: 8a76fa04-73ce-488f-82fe-b10514b1d231
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T10:12:32.930Z
---

Fix the two reds the boundary run found, at their cause. (B-30) `scripts/context-budget.mjs` and `scripts/context-bounds-proof.mjs` grade recorded sessions from an older build: the architect row reads a 2026-12-10 session (25 tools, 33 411 B, 15 194 B system) while the latest session of the current build is 18 tools / 18 593 B, and presets with no session at all are counted as out of budget ('0/11'). Make the readers name the session (id and time) they measure, grade a row only when its session belongs to the applied build, and report missing data as missing instead of out-of-budget. (B-23) `plugins/designmap/test/viewport.test.mjs:76` reads `designmap/pages/workflow.excalidraw`, which is absent from the tree and from git: make the test create its own fixture page in a temp directory and keep the assertion. Run `node scripts/context-budget.mjs`, `node scripts/context-bounds-proof.mjs` and `node --test plugins/designmap/test/*.test.mjs`, quoting exit codes. Short report.
