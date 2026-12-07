---
id: TEST-218
kind: test
title: "Матрица покрытия: ровно названные критерии, общий AC-n и требование без кейса"
status: verified
revision: 7
createdAt: 2026-12-06T10:53:47.174Z
updatedAt: 2026-12-06T16:10:15.802Z
authorRole: tester
caseId: matritsa-pokrytiya-rovno-nazvannye-kriterii-obshchiy-ac-n-i
command: "node docs/cases/drivers/t-accept-coverage.mjs"
evidenceRefs: [mxbq4g1c-9mcwb-1:green:fail, mxbq4k30-7p4ym-1:red:fail, mxbqd4ob-kpj58-1:green:pass, mxbt5per-fkcdq-1:green:pass, mxbxljuq-yqtf2-1:green:pass, mxc1fb0y-bgo1u-1:green:pass]
frozenHash: 160df778e650433a6b7e675f6a3cb669a7f224fca8331a8dacb36a1a29f00e29
reqId: REQ-350
testPath: docs/cases/drivers/t-accept-coverage.mjs
---

R-5/R5-AC-1: общий кейс покрывает ровно названные критерии, одинаковый номер критерия не связывает чужие требования, требование без кейса остаётся видимым.
