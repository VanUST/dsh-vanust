---
id: TEST-270
kind: test
title: defer-i-udalenie-keysa-ukhodyat-v-sluzhbu
status: unverified
revision: 1
createdAt: 2026-12-09T15:38:08.538Z
updatedAt: 2026-12-09T15:38:08.538Z
authorRole: ux
caseId: defer-i-udalenie-keysa-ukhodyat-v-sluzhbu
command: ""
evidenceRefs: []
frozenHash: 5b3e7adabc8309e4a854698430b498e508aad8161950b6e1731ecf22aba807a0
reqId: R-3
testPath: ""
---

Действие «Defer»/«Close requirement» в карточке отправляет служебную операцию decision (deferred с датой и причиной, rejected с причиной), а удаление кейса идёт двумя шагами: deprecate с причиной, затем remove.
