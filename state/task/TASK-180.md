---
id: TASK-180
kind: task
title: "Fix check-role-table.test.mjs expectation after the backend case surface change"
status: cancelled
revision: 7
createdAt: 2026-12-14T11:37:34.670Z
updatedAt: 2026-12-16T10:56:10.112Z
acceptance:
  - text: "`node --test scripts/test/check-role-table.test.mjs` exits 0 — the fixture and its expectation match the current `DEFAULT_ROLE_TOOLS` (case_verify, case_suite, no case_update)"
    done: false
  - text: "the assertion keeps its meaning: a profile row that loses a promised case verb is refused, by role and verb"
    done: false
  - text: "no product code changed; no restart; quote commands with exit codes"
    done: false
boardId: task-mxn769sb-xejoq9
nonScope: ["no other test, no product code"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CHECK]
role: BACKEND
scope: [scripts/test/check-role-table.test.mjs]
---

Fix the red `scripts/test/check-role-table.test.mjs` after the P2.2 policy change: the fixture removes `case_update`, `case_verify` and `case_suite` from the backend row, while the expectation still names only `case_update`; the reader now reports `case_verify` and `case_suite`. Update the fixture's removed verbs and the expected refusal text to the current `DEFAULT_ROLE_TOOLS`, keeping the assertion that a profile row losing a promised case verb is refused, by role and verb. Run the test and quote the exit code.
