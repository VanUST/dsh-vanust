---
id: TASK-239
kind: task
title: "Full make test after the role-route-proof fixture fix"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:41:51.465Z
updatedAt: 2026-12-14T15:18:22.284Z
acceptance:
  - text: "`make test` runs to completion and its summary is quoted (passed/total, quarantined count) with exit code; the `role-route-proof.mjs` step is quoted as passing inside that run"
    done: false
  - text: "if another step fails, quote its first failing line and run the remaining steps separately with exit codes; no file edited; no restart"
    done: false
  - text: "report SHORT: ≤15 lines"
    done: false
boardId: task-mxnds6hz-eniz4s
nonScope: ["no edits, no fixes — report only", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-MODEL]
role: TESTER
scope: ["full make test after the role-route-proof fixture fix: read-only measurement"]
---

Re-run the full `make test` after the role-route-proof fixture fix: background job to completion, quote its summary or the first failing step (with the remaining steps separately), and the role-route-proof step's passing line. Read-only. Short report.
