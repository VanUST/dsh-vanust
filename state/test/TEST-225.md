---
id: TEST-225
kind: test
title: "Прерванное ожидание задачи отвечает сразу, сообщение уходит работающему ребёнку"
status: verified
revision: 5
createdAt: 2026-12-06T18:13:46.655Z
updatedAt: 2026-12-06T19:22:21.769Z
authorRole: tester
caseId: prervannoe-ozhidanie-zadachi-otvechaet-srazu-soobshchenie-uk
command: "node docs/cases/drivers/cw-wait-control.mjs"
evidenceRefs: [mxc5u94l-45kqr-1:red:fail, mxc5vv80-pb9o5-1:red:fail, mxc5xaq2-i65nq-1:green:pass, mxc8aciq-s79wm-1:green:pass]
frozenHash: 0a7ff62000f449482f9ea9bb95172e84dc09ec942262adf08340e0d31b4b513a
reqId: REQ-355
testPath: docs/cases/drivers/cw-wait-control.mjs
---

REQ-355 (R-1) и REQ-356 (R-2) child-wait-control: владелец прерывает ожидание делегированной задачи, не останавливая ребёнка, и досылает работающему ребёнку сообщение, не запуская второго специалиста. Ожидание возвращает текущее состояние сразу после прерывания (state 'running', timedOut false, interrupted true, ответ без undefined), ребёнок продолжает работать и его результат читается, сообщение уходит работающему ребёнку и пишется в историю задания, а пустой текст и задание без работающего ребёнка получают названные отказы message_required и no_running_child, ничего не отправляя.
