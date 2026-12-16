---
id: TASK-190
kind: task
title: "Boundary run: make verify and make test after the test fix and repack"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:13:17.292Z
updatedAt: 2026-12-14T14:35:45.909Z
acceptance:
  - text: "`make verify` exits 0 with all fourteen checks green quoted, or the first failing check and its line are quoted"
    done: false
  - text: "`make test` exits 0 with its summary quoted, or its first failing step is quoted (list the rest of the steps separately if make stops)"
    done: false
  - text: "the installed vs in-tree versions are named and the list of tracked source files still over 500 lines is quoted by category; one line says what is not verified; no file is edited"
    done: false
boardId: task-mxn8gomd-38pwa9
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-LEAN]
role: TESTER
scope: ["the boundary run before the second extraction pass: read-only measurement"]
---

Boundary run after the acceptance-test fix, the architecture trim and the repacks: `make verify` to completion (background; quote every check's exit code and any first failing line; run remaining checks separately if make stops), `make test` to completion (quote its summary or the first failing step), name installed vs in-tree versions, list tracked source files still over 500 lines by category. Read-only, fix nothing.
