---
id: TASK-195
kind: task
title: "Extraction S5: godot-mcp.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:23:28.326Z
updatedAt: 2026-12-14T12:36:21.666Z
acceptance:
  - text: "`plugins/godot-mcp/godot-mcp.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the godot-mcp suite passes (or the touched proof scripts) and packaging is 25/25 after repacking; exports compared before/after; no behaviour, refusal text or schema change"
    done: false
  - text: "new modules listed in `files`; no lib module imports back from the entry; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn8u6qa-zffhhr
nonScope: ["other files, scripts, tests, proofs", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 74498b7f-0020-4a78-a6d1-dfa33b7aede7
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [plugins/godot-mcp/]
sessions:
  - sessionId: 74498b7f-0020-4a78-a6d1-dfa33b7aede7
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:20:56.525Z
---

Second extraction pass, slot (e): split `plugins/godot-mcp/godot-mcp.mjs` (729 lines) into lib/ modules of at most 500 lines each, bodies verbatim, the entry importing and re-exporting the public names and no lib module importing back from the entry. Run the touched suite, add modules to `files`, repack and prove `check-portability` exits 0 and `check-boundaries` stays ok. Short report.
