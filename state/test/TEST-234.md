---
id: TEST-234
kind: test
title: "Режим «Документы» показывает реестр с путём и датой, неизмеренный — «не измерено»"
status: verified
revision: 3
createdAt: 2026-12-06T20:20:40.979Z
updatedAt: 2026-12-06T20:21:26.085Z
authorRole: tester
caseId: rezhim-dokumenty-pokazyvaet-reestr-s-putem-i-datoy-neizmeren
command: "node docs/cases/drivers/pv-docs-registry.mjs"
evidenceRefs: [mxcae4zi-mfa6i-1:red:fail, mxcaebgc-00sv9-1:green:pass]
frozenHash: 0afc6cf33db7bd573c8463c53bdea057985d0c89b79a2a147206cdf30731b75a
reqId: REQ-362
testPath: docs/cases/drivers/pv-docs-registry.mjs
---

REQ-362 (R-2 board-and-panel-extras): режим «Документы» показывает живые документы с путём и датой проверки, недоступный реестр читается «не измерено» с причиной, документ открывается только на чтение, а отказ чтения назван.
