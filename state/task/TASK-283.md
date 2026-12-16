---
id: TASK-283
kind: task
title: "Final boundary run after the four boundary fixes"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:04:56.388Z
updatedAt: 2026-12-15T11:58:10.670Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (16 checks expected; check-boundaries gate ok 5 excepted; check-file-size ~587 files max 500; check-portability 25/25; emit-shared-doc-block ok)"
    done: false
  - text: "`make test` runs to completion and the summary is quoted (expected 206 selected, 0 quarantined, all pass); if a step fails quote the first failing step and the rest separately"
    done: false
  - text: "installed vs in-tree versions quoted; no file edited; report SHORT: ≤15 lines"
    done: false
boardId: task-mxolh4q4-cz86vl
chore: true
choreReason: "Boundary run after the four boundary fixes (bench harness removed, taskboard-role-proof 17/17, two panel tests updated); read-only measurement."
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UXPANEL]
role: TESTER
scope: ["final boundary run before installation: read-only"]
---

Final boundary run before installation: `make verify` to completion (16 checks) and `make test` to completion (expected 206 steps, 0 quarantined, all pass) after the bench removal, the taskboard-role-proof update and the two panel test updates; quote every exit code, the summary and installed vs in-tree versions. Read-only.
