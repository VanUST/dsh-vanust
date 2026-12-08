---
id: TEST-241
kind: test
title: podtverzhdenie-sokhraneniya-vidno-posle-zakrytiya-kartochki
status: verified
revision: 7
createdAt: 2026-12-08T11:09:02.881Z
updatedAt: 2026-12-08T11:19:10.175Z
authorRole: tester
caseId: podtverzhdenie-sokhraneniya-vidno-posle-zakrytiya-kartochki
command: "node docs/cases/drivers/pv-save-confirmation-visible.mjs"
evidenceRefs: [mxeljtxl-nzfmy-1:red:fail, mxeljzkp-xv09n-1:green:pass, mxelvubi-xp7k1-1:red:fail, mxelw7w4-l6uis-1:red:fail, mxelwljj-udkc0-1:green:pass]
frozenHash: 46b3ec5f7907f69432c3cfa065f652e010ccf30cc670e0d7f33b6d7b990152e8
reqId: REQ-357
testPath: docs/cases/drivers/pv-save-confirmation-visible.mjs
---

После сохранения требования из панели владелец видит видимое подтверждение успеха (элемент с role=status вне карточки), которое не исчезает вместе с закрывшейся карточкой, и то же подтверждение несёт всегда смонтированный скрытый объявитель для скринридера; сохранение остаётся одним /analysis upsert, карточка закрывается, а запись читается из нового контекста браузера.
