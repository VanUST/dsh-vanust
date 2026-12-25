---
id: TEST-070
kind: test
title: "H04: полная приёмка постоянного архитектора, брифа, ask/reply, маршрута и панелей"
status: verified
revision: 9
createdAt: 2026-12-19T08:36:10.839Z
updatedAt: 2026-12-23T10:51:18.130Z
authorRole: tester
caseId: h04-polnaya-priemka-postoyannogo-arkhitektora-brifa-ask-repl
command: "node docs/cases/h04-architect/acceptance.mjs"
evidenceRefs: [mxu5xquu-myihk-1:red:fail, mxu5xv7q-6wb0o-1:green:pass, mxu6j5px-f2kal-1:red:fail, mxu6jrvt-dq9y9-1:green:pass, mxyu9yxj-bnavh-1:green:fail, mxyuq8np-kvd0o-1:green:pass, my00ijtx-53yhh-1:green:pass]
frozenHash: 4014a9b40c7f772105b5566a581f5eb9edb2ac3a3d2efe229cb9d8537122c9ee
reqId: R-H08
testPath: docs/cases/h04-architect/acceptance.mjs
---

H04 целиком: один постоянный архитектор чата и возврат к нему, полный бриф из 10 полей, дословные ask/reply, один открытый вопрос, просрочка как отметка, отказ устаревшего ответа, переключатель адресата в заголовке чата, xhigh и видимый fallback по ARCH-H-22 (тихая подмена модели запрещена), отказ чужого маршрута и занятость архитектора (R-H03, R-H08, R-H09, R-H10, R-H11, R-H26).
