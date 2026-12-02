---
id: TEST-143
kind: test
title: "A board restores the missing open rows from the project journal"
status: verified
revision: 5
createdAt: 2026-12-02T10:40:52.226Z
updatedAt: 2026-12-02T11:01:36.476Z
authorRole: tester
caseId: a-board-restores-the-missing-open-rows-from-the-project-jour
command: "node docs/cases/drivers/taskboard-restore-acceptance.mjs"
evidenceRefs: [mx5zwfl6-fkur9-1:red:fail, mx5zwsg7-b14fw-1:red:fail, mx60mxip-otppi-1:green:pass]
frozenHash: 6c520fec9eac9a056a91042801d9ed8656244552a399a01b894cf22bac235311
reqId: REQ-326
testPath: docs/cases/drivers/taskboard-restore-acceptance.mjs
---

The board restores a missing open TASK row from the project journal on load: after the load it holds a row for every open TASK (open, active, review, blocked) with that TASK's boardId, the row keeps the journal's status and title with revision 1, a done or cancelled TASK and a TASK without boardId are never resurrected, each restored row gets one log record, and a repeated load with nothing to restore writes neither the board nor the project journal (REQ-326 FR1, REQ-327 FR2, REQ-328 NFR1; CT-RESTORE).
