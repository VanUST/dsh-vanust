---
id: TEST-271
kind: test
title: save-case-peredaet-expectedrevision
status: unverified
revision: 1
createdAt: 2026-12-09T15:52:15.744Z
updatedAt: 2026-12-09T15:52:15.744Z
authorRole: ux
caseId: save-case-peredaet-expectedrevision
command: ""
evidenceRefs: []
frozenHash: dfd1a745b1931073b7ce6086731e6569f34b2433f9ea56edd6a6595ae1d9ee9d
reqId: R-3
testPath: ""
---

Сохранение кейса из панели отправляет /test-cases update с expectedRevision из записи кейса и только с объявленными полями; после ответа форма закрывается и Edit case/Delete case возвращаются, удаление идёт двумя шагами с ревизиями.
