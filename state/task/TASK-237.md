---
id: TASK-237
kind: task
title: "Boundary run after the implementation wave: make verify and make test"
status: cancelled
revision: 7
createdAt: 2026-12-14T14:35:45.278Z
updatedAt: 2026-12-14T15:24:33.091Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (14 checks plus the new `check-file-size` with the ratchet); if `make` stops at a red step, the remaining checks are run separately and quoted with their first failing line"
    done: false
  - text: "`make test` runs to completion (background job); quote its summary (passed/total, quarantined count) or the first failing step and the remaining steps separately if it stops"
    done: false
  - text: "the installed vs in-tree versions are named (the owner may not have installed yet); the tracked source-file inventory over 500 lines is quoted (expected none); no file is edited; report SHORT: ≤25 lines"
    done: false
boardId: task-mxndk2z9-4jn6j3
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-LEAN]
role: TESTER
scope: ["boundary run after the implementation wave: read-only measurement"]
---

Boundary run after the implementation wave: `make verify` to completion (background job; quote every check's exit code and any first failing line; run the remaining checks separately if make stops), `make test` to completion (quote its summary or the first failing step and the rest separately), name installed vs in-tree package versions, and quote the tracked >500-line source inventory (expected none under the ceiling). Read-only, fix nothing. Short report.
