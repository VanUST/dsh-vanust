---
id: TEST-242
kind: test
title: r-3-odno-deystvie-vladeltsa-tri-kriteriya
status: verified
revision: 3
createdAt: 2026-12-08T11:38:24.756Z
updatedAt: 2026-12-08T11:38:47.373Z
authorRole: tester
caseId: r-3-odno-deystvie-vladeltsa-tri-kriteriya
command: "node docs/cases/drivers/pv-r3-owner-action.mjs"
evidenceRefs: [mxemlmuk-4n5xu-1:red:fail, mxemlt7l-jmill-1:green:pass]
frozenHash: f82c1be2837d14cd5a2d4c739c507cc25e069e9eea124c759288d764f5abbfde
reqId: REQ-357
testPath: docs/cases/drivers/pv-r3-owner-action.mjs
---

R-3 (REQ-357) как одно действие владельца: правка текста, веса и критериев требования сохраняется одним /analysis upsert и читается из другой сессии (PX-AC-1); поля и список не ломаются на 1499×1126 и 1280 (PX-AC-2); оболочка английская, текст записи на языке записи, идентификаторы дословны (PX-AC-3). Один прогон на одной зафиксированной сборке.
