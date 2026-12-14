---
id: TEST-010
kind: test
title: "task_wait wakes on a neighbour task's change and still returns a finished named task or times out"
status: verified
revision: 3
createdAt: 2026-12-14T09:18:16.146Z
updatedAt: 2026-12-14T09:18:30.115Z
authorRole: tester
caseId: task-wait-wakes-on-a-neighbour-task-s-change-and-still-retur
command: "node --test tests/acceptance-task-wait.test.mjs"
evidenceRefs: [mxn28df6-qk2tm-1:red:fail, mxn28jvz-d7ufk-1:green:pass]
frozenHash: 3ac69b7a611bb7682dd80a4adb724c1c91e67753b877476b3fdd666b40dfb501
reqId: REQ-017
testPath: tests/acceptance-task-wait.test.mjs
---

The orchestrator's task wait wakes on a change of any task on the board, not only the named one: a neighbouring task that finishes while the wait runs is reported with which task changed and how (R-WAIT AC-1, REQ-017). A named task that finishes still returns its result, and a timeout returns the current state without stopping the child.
