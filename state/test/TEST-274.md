---
id: TEST-274
kind: test
title: "OV-4: строка задачи показывает текущий запуск ребёнка"
status: verified
revision: 3
createdAt: 2026-12-09T17:01:17.677Z
updatedAt: 2026-12-09T17:01:39.588Z
authorRole: tester
caseId: ov-4-stroka-zadachi-pokazyvaet-tekushchiy-zapusk-rebenka
command: "node docs/cases/drivers/ov4-run-row.mjs"
evidenceRefs: [mxgdktkk-fs1ks-1:red:fail, mxgdky15-u0m1b-1:green:pass]
frozenHash: dd725645f82f90c6d8bbd8a2c462e6fa9a0bc307596a13f8ecc8f36f26fd9bf4
reqId: OV-4
testPath: docs/cases/drivers/ov4-run-row.mjs
---

Строка задачи показывает время текущего запуска ребёнка и различает работу и ожидание приёмки; время не берётся из возраста сессии или updatedAt задачи.
