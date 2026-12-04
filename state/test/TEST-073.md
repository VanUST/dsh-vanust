---
id: TEST-073
kind: test
title: "A-1: сигнал «непонятно» и выборочный аудит — сигнал, список, статус"
status: verified
revision: 3
createdAt: 2026-12-04T17:59:45.996Z
updatedAt: 2026-12-04T17:59:52.760Z
authorRole: tester
caseId: a-1-signal-neponyatno-i-vyborochnyy-audit-signal-spisok-stat
command: "node docs/cases/drivers/t-live-clarity.mjs"
evidenceRefs: [mx9agiju-ho46x-1:red:fail, mx9agkq7-5fbu0-1:green:pass]
frozenHash: ec455be66f97ee57135fa8614fc5cce7f4d93936312cd477e24cdd15721ad54c
reqId: REQ-021
testPath: docs/cases/drivers/t-live-clarity.mjs
---

A-1 (REQ-021): сигнал владельца «непонятно» попадает в журнал с адресом записи и дословной цитатой, выборочный аудит возвращает список записей без человеческой формулировки или с непонятным текстом с адресами, а сигнал не меняет статус требования и не закрывает задачу.
