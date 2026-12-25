---
id: TEST-068
kind: test
title: "Повтор по causeId: только открытые версии, новая версия полным набором, старые строки runId:null"
status: verified
revision: 7
createdAt: 2026-12-19T08:32:41.339Z
updatedAt: 2026-12-22T10:08:13.458Z
authorRole: tester
caseId: povtor-po-causeid-tolko-otkrytye-versii-novaya-versiya-polny
command: "node docs/cases/h05-verification/retry.mjs"
evidenceRefs: [mxu5taa6-cs3i8-1:red:fail, mxu5tfy9-vempz-1:green:pass, mxu68swo-49qci-1:red:fail, mxu69b4l-zl9zg-1:green:pass, mxyjjcwi-iv40x-1:green:pass]
frozenHash: b7d1231316fc61144f73bc333e0629491dd195900942981f0b73ef9556913446
reqId: R-H14
testPath: docs/cases/h05-verification/retry.mjs
---

case_retry/case-retry по causeId запускает только открытые совпавшие версии, изменённая версия измеряется полным новым набором, старые строки подготовки остаются runId:null, успешный повтор снимает только измеренные checkId, прежние отметки сохраняются (R-H14, R-H12).
