---
id: TEST-161
kind: test
title: "Право владельца: incident и severity без владельца отклоняются"
status: verified
revision: 5
createdAt: 2026-12-03T18:29:20.070Z
updatedAt: 2026-12-09T11:10:00.850Z
authorRole: tester
caseId: pravo-vladeltsa-incident-i-severity-bez-vladeltsa-otklonyayu
command: "node docs/cases/drivers/t-live-b5.mjs"
evidenceRefs: [mx7w2sv9-51vd4-1:red:fail, mx7w2uov-zjodf-1:green:pass, mx7wqxqp-ave2f-1:green:pass, mxg10qld-7enw2-1:green:pass]
frozenHash: 8cc0328b5daea494d4c36156f1cd092ddc309ac008c0e43b6e71310c12634fda
reqId: W-1
testPath: docs/cases/drivers/t-live-b5.mjs
---

B5 AC-2: class=incident и severity ставит только владелец или агент с дословной цитатой владельца; иначе отказ с кодом.
