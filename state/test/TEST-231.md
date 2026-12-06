---
id: TEST-231
kind: test
title: "Строка задачи показывает модель и бюджет из заголовка запроса ребёнка"
status: verified
revision: 5
createdAt: 2026-12-06T19:52:50.468Z
updatedAt: 2026-12-06T20:00:27.044Z
authorRole: tester
caseId: stroka-zadachi-pokazyvaet-model-i-byudzhet-iz-zagolovka-zapr
command: "node docs/cases/drivers/tb-route-line.mjs"
evidenceRefs: [mxc9e3g5-guh2x-1:red:fail, mxc9eicz-36s1w-1:red:fail, mxc9eovb-s6fxi-1:green:pass, mxc9nauj-am3kn-1:green:pass]
frozenHash: 4774d56255c96c0b6aec8caa5a3e0a77c7b74cb3a2182f1ecf24e82bc011b209
reqId: REQ-358
testPath: docs/cases/drivers/tb-route-line.mjs
---

REQ-358 (R-4 task-route): строка задачи показывает модель и бюджет из заголовка запроса ребёнка под пресетом, строка без записанного заголовка читается «не измерено», а смена заголовка видна той же смонтированной панелью без перезагрузки.
