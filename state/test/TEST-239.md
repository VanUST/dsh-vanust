---
id: TEST-239
kind: test
title: sokhranenie-trebovaniya-chitaetsya-iz-drugoi-sessii
status: verified
revision: 7
createdAt: 2026-12-07T15:33:58.042Z
updatedAt: 2026-12-08T11:19:25.973Z
authorRole: tester
caseId: sokhranenie-trebovaniya-chitaetsya-iz-drugoi-sessii
command: "node docs/cases/drivers/pv-cross-session-save.mjs"
evidenceRefs: [mxdfl38d-hpxcb-1:green:pass, mxdfliqc-31khg-1:red:fail, mxdflvyx-yozt1-1:red:fail, mxdfm90c-xqyfv-1:green:pass, mxelkd6g-xlot7-1:green:pass, mxelwy1p-wne8y-1:green:pass]
frozenHash: 4115fd0a5ad179a5f58a776ff3af1f52cd9ee5be7235997a805f1ae9b2ed1e0c
reqId: REQ-357
testPath: docs/cases/drivers/pv-cross-session-save.mjs
---

Сохранение требования из панели действительно записано: после одной правки текста, веса и критериев запись читается из нового контекста браузера через публичный путь панели, а файл записи анализа содержит те же три значения на следующей ревизии.
