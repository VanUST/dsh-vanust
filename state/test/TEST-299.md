---
id: TEST-299
kind: test
title: "Ask и reply: один открытый вопрос, дословный текст, повтор messageId, просрочка и устаревший снимок"
status: verified
revision: 6
createdAt: 2026-12-18T16:41:31.005Z
updatedAt: 2026-12-19T08:53:13.657Z
authorRole: tester
caseId: ask-i-reply-odin-otkrytyy-vopros-doslovnyy-tekst-povtor-mess
command: "node docs/cases/h04-architect/ask-reply.mjs"
evidenceRefs: [mxt7u6im-5b47g-1:red:fail, mxt7udf2-j6w4u-1:green:pass, mxu6j33q-pirpz-1:red:fail, mxu6jcpc-xg5wx-1:green:pass]
frozenHash: bf747672a52f8ee4319c6cc4b6ffef3d702d19bc0e41c73f8826e0e2ac199e62
reqId: R-H26
testPath: docs/cases/h04-architect/ask-reply.mjs
---

Tool ask/reply передают вопрос и полный ответ дословно, держат один открытый вопрос, повтор messageId не создаёт дубль и не шлёт заново, waitUntil по просрочке только отмечает вопрос, неполный бриф отказ, устаревший снимок отклонён architect_answer_stale (R-H26, R-H08, R-H09, R-H03).
