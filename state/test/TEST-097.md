---
id: TEST-097
kind: test
title: "H09: бриф и ревью рискованной задачи сохраняют ограничения, владельца правила и пример дублирования"
status: verified
revision: 4
createdAt: 2026-12-22T17:08:52.647Z
updatedAt: 2026-12-22T17:11:40.972Z
authorRole: tester
caseId: h09-brif-i-revyu-riskovannoy-zadachi-sokhranyayut-ogranichen
command: "node docs/cases/h09-brief/check.mjs"
evidenceRefs: [mxyykkv0-ggcxe-1:red:fail, mxyykphy-n1lzd-1:green:fail, mxyynxek-btdcq-1:green:pass]
frozenHash: 71b62e3c1cdba609e38e0c34403ab8d30e8ab43d65a10a32f886b29393d054f9
reqId: R-H09
testPath: docs/cases/h09-brief/check.mjs
---

R-H09 AC-1/AC-2/AC-3: бриф сохраняет обязательные ограничения пункта и условия возврата; бриф рискованной задачи называет владельца правила, что нельзя дублировать и формально работающий неприемлемый пример; ревью обнаруживает вариант с дублированием правила даже при работающем примере и называет файл и строку.
