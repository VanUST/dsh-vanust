---
id: TASK-181
kind: task
title: "Final confirmation run: make verify and make test"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:39:44.156Z
updatedAt: 2026-12-14T12:23:10.781Z
acceptance:
  - text: "`make verify` exits 0 with all twelve checks' codes quoted, or the first failing check and its line are quoted"
    done: false
  - text: "`make test` exits 0 with its summary quoted, or its first failing step is quoted (run remaining steps separately if make stops)"
    done: false
  - text: "the installed vs in-tree package versions are named; no file is edited; the report is ≤20 lines"
    done: false
boardId: task-mxn79s9x-2pypjs
nonScope: ["no edits, no fixes — report only"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-LEAN]
role: TESTER
scope: ["the final confirmation run: read-only measurement"]
---

Final confirmation run after the last two fixes: `make verify` to completion (background job; quote every check's exit code and the first failing line of each red; run remaining checks separately if make stops), `make test` to completion (quote its summary or its first failing step), name installed vs in-tree package versions. Read-only, fix nothing.
