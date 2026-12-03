---
id: TEST-021
kind: test
title: "Строка задачи несёт класс, тяжесть и classBy в проекции"
status: verified
revision: 3
createdAt: 2026-12-03T18:29:19.762Z
updatedAt: 2026-12-03T18:29:26.347Z
authorRole: tester
caseId: stroka-zadachi-neset-klass-tyazhest-i-classby-v-proektsii
command: "node docs/cases/drivers/t-live-b5.mjs"
evidenceRefs: [mx7w2p2o-wcir4-1:red:fail, mx7w2qp8-mx06n-1:green:pass]
frozenHash: 8cc0328b5daea494d4c36156f1cd092ddc309ac008c0e43b6e71310c12634fda
reqId: W-1
testPath: docs/cases/drivers/t-live-b5.mjs
---

B5 AC-1: строка задачи несёт class (incident|committed|improvement), severity только у incident и classBy {by, quote?}; поля видны в проекции.
