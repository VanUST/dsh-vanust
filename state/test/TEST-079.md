---
id: TEST-079
kind: test
title: "Живой task_wait сохраняет результат до завершения и возвращает его при прерывании"
status: verified
revision: 3
createdAt: 2026-12-21T15:15:24.920Z
updatedAt: 2026-12-21T15:15:39.416Z
authorRole: tester
caseId: zhivoy-task-wait-sokhranyaet-rezultat-do-zaversheniya-i-vozv
command: "node docs/cases/h13-reliability/r53-live-task-wait.mjs"
evidenceRefs: [mxxf2qby-ffljp-1:red:fail, mxxf2tp0-wxduk-1:green:pass]
frozenHash: 377e9a48e99d163ca0f4766228ec12eb30685e2b8749b233b1ad90c22da6f497
reqId: R-H53
testPath: docs/cases/h13-reliability/r53-live-task-wait.mjs
---

R-H53 (REQ-109, ARCH-H-23): результат ребёнка сохраняется до завершения живым ожиданием task_wait, прерванный task_wait возвращает последнее сохранённое состояние или результат, потеря ожидания не удаляет уже полученный результат.
