---
id: TASK-255
kind: task
title: "Boundary run with TEST_QUARANTINE empty (all six checks back)"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:14:44.384Z
updatedAt: 2026-12-14T16:18:43.945Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (15 checks; check-file-size 572 files max 500; portability 25/25)"
    done: false
  - text: "`make test` runs to completion with 0 quarantined and its summary quoted (expected 201 selected, all pass) — if a step is red, quote the first failing step and run the rest separately"
    done: false
  - text: "installed vs in-tree versions quoted; no file edited; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnh3maw-vu9whx
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: ["boundary after un-quarantine: read-only measurement"]
---

Run the boundary after all six previously quarantined checks returned to the suite (TEST_QUARANTINE empty): `make verify` to completion and `make test` to completion; quote every check's exit code, the test summary (expected 0 quarantined), and installed vs in-tree versions. Read-only. Short report.
