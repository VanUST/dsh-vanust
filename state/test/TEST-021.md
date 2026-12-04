---
id: TEST-021
kind: test
title: "Строка задачи несёт класс, тяжесть и classBy в проекции"
status: verified
revision: 5
createdAt: 2026-12-03T18:29:19.762Z
updatedAt: 2026-12-04T10:28:21.776Z
authorRole: tester
caseId: stroka-zadachi-neset-klass-tyazhest-i-classby-v-proektsii
command: "node docs/cases/drivers/t-live-b5.mjs"
evidenceRefs: [mx7w2p2o-wcir4-1:red:fail, mx7w2qp8-mx06n-1:green:pass, mx7wqvwj-4ynt0-1:green:pass]
frozenHash: 5d05eba3091176f662f4a02d3a0e443a7b3445692abbb4965e00934b22714079
reqId: REQ-008
testPath: docs/cases/drivers/t-live-b5.mjs
---

B5 AC-1: строка задачи несёт class (incident|committed|improvement), severity только у incident и classBy {by, quote?}; поля видны в проекции.
