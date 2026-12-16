---
id: TASK-260
kind: task
title: "R-LEAN group 3: rewrite designmap + b5/b6/b7 source-text tests to behaviour"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:22:12.796Z
updatedAt: 2026-12-14T16:37:23.869Z
acceptance:
  - text: "`plugins/designmap/test/editor-surface.test.mjs`, `tests/b5/incident.test.mjs`, `tests/b6/preemption.test.mjs`, `tests/b7/change-class.test.mjs` no longer scan product source text with regexes; each rewritten assertion drives the real behaviour (call the tool/service and assert the result/code, or import owner-exported constants) with the same coverage"
    done: false
  - text: "each rewritten test passes (`node --test ...` exit 0) and keeps its frozen baseline line count; `node --test tests/b5/*.test.mjs tests/b6/*.test.mjs tests/b7/*.test.mjs` pass; `check-file-size` exit 0; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnhd682-ws83dq
nonScope: ["no edits to orchestrator/role-model/test-cases tests (group 1) or panel tests (group 2)", "no product edits unless a real defect", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CHECK]
role: BACKEND
scope: [plugins/designmap/test/editor-surface.test.mjs, tests/b5/incident.test.mjs, tests/b6/preemption.test.mjs, tests/b7/change-class.test.mjs]
---

R-LEAN debt, group 3: rewrite four tests that scan product source text with regexes into behaviour assertions or owner-exported constants without losing coverage: plugins/designmap/test/editor-surface.test.mjs:88-141 (18 regexes over PAGE/FRAME/STYLES), tests/b5/incident.test.mjs:85-86, tests/b6/preemption.test.mjs:73-77, tests/b7/change-class.test.mjs:34-39. Call the real tool/service and assert the result, or import constants; the temp mutated copy for the wrong-product control stays allowed. Keep the frozen file-size baseline; prove each test and the b5-b7 suites pass; quote commands with exit codes. Short report.
