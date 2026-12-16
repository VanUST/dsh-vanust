---
id: TEST-041
kind: test
title: "Экран плана читаем на длинных сессиях и адаптируется к новому плану без ручной перенастройки"
status: verified
revision: 3
createdAt: 2026-12-16T09:47:36.193Z
updatedAt: 2026-12-16T09:47:53.194Z
authorRole: tester
caseId: ekran-plana-chitaem-na-dlinnykh-sessiyakh-i-adaptiruetsya-k
command: "node --test tests/cases/plan-window.test.mjs"
evidenceRefs: [mxpy5yhf-m2orn-1:red:fail, mxpy636n-fiow5-1:green:pass]
frozenHash: 2675fb34d7fb5b5ecf7f30ceaa9d7d2a7ff6390eb1232a0414f92682d02a594f
reqId: R-PLANVIEW
testPath: tests/cases/plan-window.test.mjs
---

Экран плана адаптируется к изменениям тестов и требований и к добавлению нового плана без ручной перенастройки; на длинных сессиях остаётся читаемым (показ окнами/сворачивание/фильтры). Критерий R-PLANVIEW AC-2.
