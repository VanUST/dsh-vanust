---
id: TASK-261
kind: task
title: "Boundary run after R-LEAN test rewrites (19 files)"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:31:37.830Z
updatedAt: 2026-12-15T10:31:56.730Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (15 checks; check-file-size 572 files max 500; portability 25/25)"
    done: false
  - text: "`make test` runs to completion with its summary quoted (expected 201/201, 0 quarantined); if any step is red, quote the first failing step and run the rest separately"
    done: false
  - text: "installed vs in-tree versions quoted; no file edited; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnhpcid-42w88x
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: ["boundary after R-LEAN test rewrites: read-only measurement"]
---

Boundary run after the R-LEAN test rewrites (19 tests moved from source-text scans to behaviour or owner constants): `make verify` to completion and `make test` to completion; quote every check's exit code, the test summary (expected 201/201, 0 quarantined), and installed vs in-tree versions. Read-only. Short report.
