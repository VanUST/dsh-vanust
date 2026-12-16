---
id: TASK-282
kind: task
title: "Update panel-proof-return and panel-navigation tests for the redesigned panel"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:03:41.629Z
updatedAt: 2026-12-15T11:04:57.567Z
acceptance:
  - text: "`plugins/project-state/test/panel-proof-return.test.mjs` passes against the new panel: check what the redesigned screen actually renders for the file's cases (the group line, the fallen case name, the 'no evidence' line — the new labels are Russian, e.g. plan.mjs 'Осталось'), update the test to the real rendering keeping the assertion's meaning; if the screen truly lost a fact, report it (do not edit product code)"
    done: false
  - text: "`plugins/taskboard/test/panel-navigation.test.mjs` passes: the detail-column toggle label assertion matches the new panel (or report the real defect)"
    done: false
  - text: "`node --test plugins/project-state/test/*.test.mjs` and `node --test plugins/taskboard/test/*.test.mjs` pass; quote commands and exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxolfj07-zk8sm3
nonScope: ["no product code edits", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UXPANEL]
role: TESTER
scope: [plugins/project-state/test/panel-proof-return.test.mjs, plugins/taskboard/test/panel-navigation.test.mjs]
---

Diagnose and update the two tests that fail against the redesigned panel 0.1.135: `plugins/project-state/test/panel-proof-return.test.mjs` and `plugins/taskboard/test/panel-navigation.test.mjs`. Check what the new panel actually renders for the same cases (labels are now Russian), update the tests to the real rendering without weakening their assertions; if the panel really lost a fact, report the defect with file:line instead of editing product code. Prove both suites green and quote commands with exit codes. Short report.
