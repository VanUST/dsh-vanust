---
id: TEST-202
kind: test
title: "Один прогон W-2 покрывает смену, отказ без цитаты, invariant-дифф и класс при закрытии"
status: verified
revision: 7
createdAt: 2026-12-03T20:50:32.880Z
updatedAt: 2026-12-04T10:28:23.876Z
authorRole: tester
caseId: odin-progon-w-2-pokryvaet-smenu-otkaz-bez-tsitaty-invariant
command: "node docs/cases/drivers/t-live-w2.mjs"
evidenceRefs: [mx8149zf-19c20-1:red:fail, mx814t4t-6w1rk-1:red:fail, mx814yec-uk0wb-1:green:pass, mx8qu3hi-3b9o7-1:green:pass]
frozenHash: fa117930690526612ebefbeb992919dcffb0dae384438125e08fc34db29da5d5
reqId: REQ-330
testPath: docs/cases/drivers/t-live-w2.mjs
---

W-2: смена требования одной операцией с отчётом о влиянии и цитатой владельца; invariant-дифф не правит docs/cases и требует зелёный кейс; объявленный класс не легче фактического диффа при закрытии.
