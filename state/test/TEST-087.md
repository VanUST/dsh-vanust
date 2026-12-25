---
id: TEST-087
kind: test
title: "H11/R-H41: прогноз и условие опровержения, история и пересмотр с причиной"
status: verified
revision: 6
createdAt: 2026-12-22T13:57:04.761Z
updatedAt: 2026-12-22T14:04:51.864Z
authorRole: tester
caseId: h11-r-h41-prognoz-i-uslovie-oproverzheniya-istoriya-i-peresm
command: "node docs/cases/h18-h11/forecast.mjs"
evidenceRefs: [mxyrqfdb-hnerj-1:red:fail, mxyrqlh0-c3zck-1:green:pass, mxyrzk6u-6wlwj-1:red:fail, mxyrzogo-i7zhc-1:green:pass]
frozenHash: 8170a86197b00b4bc48684d80d2ba553b2a3ef2d1edbf11675e3114e0ae3eb18
reqId: R-H41
testPath: docs/cases/h18-h11/forecast.mjs
---

R-H41: до работы в записи требования/решения есть forecast и falsification; неизвестное остаётся «не измерено», не нулём; агент через публичный upsert пересматривает forecast/falsification решения с причиной, история сохраняет before/after; изменение остальных полей решения агентом требует владельца; старый прогноз сохраняется в истории.
