---
id: TEST-044
kind: test
title: "Хронология плана с несколькими пунктами и связями читаема в окне на длинной сессии"
status: verified
revision: 3
createdAt: 2026-12-16T09:50:36.960Z
updatedAt: 2026-12-16T09:51:00.211Z
authorRole: tester
caseId: khronologiya-plana-s-neskolkimi-punktami-i-svyazyami-chitaem
command: "node --test tests/cases/plan-chronology.test.mjs"
evidenceRefs: [mxpy9srt-3w8v8-1:red:fail, mxpya3i1-utmv9-1:green:pass]
frozenHash: c1d2f3d1fdbe4d6e09db70548d194107c69c19b4b246a9799abe18d31d4c2301
reqId: R-PLANVIEW
testPath: tests/cases/plan-chronology.test.mjs
---

Экран плана показывает хронологию и несколько пунктов плана, связи требований, кейсов и задач с пунктами, включая запланированные пункты; экран адаптируется к изменениям тестов и требований и к новому плану без ручной перенастройки и остаётся читаемым на длинных сессиях (окно, узкий список). Критерии R-PLANVIEW AC-1 и AC-2 в одном прогоне.
