---
id: TEST-045
kind: test
title: "Ожидание задачи просыпается на изменение любой задачи доски и называет изменившуюся"
status: verified
revision: 3
createdAt: 2026-12-16T10:49:18.170Z
updatedAt: 2026-12-16T10:50:39.326Z
authorRole: tester
caseId: ozhidanie-zadachi-prosypaetsya-na-izmenenie-lyuboy-zadachi-d
command: "node --test tests/acceptance-task-wait.test.mjs"
evidenceRefs: [mxq0e7u9-193ly-1:red:fail, mxq0erhd-uzp32-1:green:pass]
frozenHash: 7776ed5153cfb1dcc6166febe70a565ba2f20fd99e833d60c21cddfcf6de5a4e
reqId: R-WAIT
testPath: tests/acceptance-task-wait.test.mjs
---

Ожидание задачи просыпается на изменение любой задачи на доске, а не только названной: соседняя задача, завершившаяся во время ожидания, возвращается с названием изменившейся задачи и переходом. Критерий R-WAIT AC-1.
