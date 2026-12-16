---
id: TASK-280
kind: task
title: "Boundary run after panel 0.1.135 and the settled slots"
status: cancelled
revision: 6
createdAt: 2026-12-15T10:58:42.104Z
updatedAt: 2026-12-15T11:03:42.731Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (15 checks; check-file-size should now pass with the driver trimmed to baseline; check-portability 25/25 with the new panel 0.1.135, analysis 0.1.75, test-cases 0.87, taskboard 0.149, state-feed 0.28, orchestrator 0.142)"
    done: false
  - text: "`make test` runs to completion and the summary is quoted (0 quarantined expected, 201+ selected with the new test files); if any step fails quote the first failing step and run the rest separately"
    done: false
  - text: "installed vs in-tree versions quoted; no file edited; report SHORT: ≤15 lines"
    done: false
boardId: task-mxol94j1-dp41mh
chore: true
choreReason: "Boundary run after the panel rework and the R-LIFECYCLE/R-INTAKE/P2.3 slots settled; read-only measurement."
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UXPANEL]
role: TESTER
scope: ["boundary after the UX panel rework: read-only measurement"]
---

Boundary run after the panel rework (0.1.135) and all the in-flight slots settled: `make verify` to completion and `make test` to completion; quote every check's exit code, the test summary (0 quarantined expected), and installed vs in-tree versions. Read-only.
