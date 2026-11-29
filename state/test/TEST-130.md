---
id: TEST-130
kind: test
title: "Иерархия в видах: инициатива в требовании и индекс кейсов"
status: verified
revision: 3
createdAt: 2026-11-29T11:43:46.957Z
updatedAt: 2026-11-29T11:43:54.276Z
authorRole: backend
caseId: ierarkhiya-v-vidakh-initsiativa-v-trebovanii-i-indeks-keysov
command: "node --test plugins/project-state/test/views.test.mjs"
evidenceRefs: [mx1rtpu4-kx9bg-1:red:fail, mx1rtsq1-3sda0-1:green:pass]
frozenHash: cc2a236c5f2614f7455f6e08366fb37524aa62a7a735378b1d85dc7037e23052
reqId: REQ-313
testPath: plugins/project-state/test/views.test.mjs
---

REQ-313: панель получает иерархию из сгенерированных видов: строка REQ в state/views/index.json несёт initiative и requirementId, а state/views/cases.json — все кейсы с последним записанным прогоном и пометкой отсутствующего или неизвестного reqId.
