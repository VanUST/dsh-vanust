---
id: TEST-214
kind: test
title: "Делегирование: ожидание одним вызовом, компактная заметка и полный бриф"
status: verified
revision: 9
createdAt: 2026-12-06T10:50:51.319Z
updatedAt: 2026-12-06T14:23:04.551Z
authorRole: tester
caseId: delegirovanie-ozhidanie-odnim-vyzovom-kompaktnaya-zametka-i
command: "node docs/cases/drivers/t-accept-delegation.mjs"
evidenceRefs: [mxbq0nw9-w4acm-1:green:fail, mxbq0ym9-f91c5-1:green:pass, mxbq1izj-yr4k3-1:red:fail, mxbq1n5k-dit7d-1:green:pass, mxbqd9rb-lkdgm-1:green:pass, mxbt5khj-tpmg5-1:green:pass, mxbxlftz-tbjow-1:green:pass]
frozenHash: 53e48283a1a00062e270ad26da3b8f84d7816041cece18fae1fd3f51ec541657
reqId: REQ-349
testPath: docs/cases/drivers/t-accept-delegation.mjs
---

R-3/R4: родительская сессия получает пригодный результат task_wait одним вызовом (и состояние без ошибки на тайм-ауте), task_note отвечает компактно с новой ревизией, длинный бриф не теряет inputs и критерии, а блок ревьюера называет базовую версию и изменённые пути. Критерии R4-AC-1, R4-AC-2, R4-AC-3, R3-AC-1, R3-AC-3.
