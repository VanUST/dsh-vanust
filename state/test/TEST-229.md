---
id: TEST-229
kind: test
title: "Правка критериев сохраняет id неизменённых строк и не возвращает удалённый"
status: verified
revision: 5
createdAt: 2026-12-06T19:25:10.187Z
updatedAt: 2026-12-06T19:30:01.159Z
authorRole: tester
caseId: pravka-kriteriev-sokhranyaet-id-neizmenennykh-strok-i-ne-voz
command: "node docs/cases/drivers/pv-criteria-ids.mjs"
evidenceRefs: [mxc8eo2o-q1xik-1:green:pass, mxc8k338-r2ssg-1:red:fail, mxc8k778-ypzj8-1:green:pass]
frozenHash: a958d78c722d40b772fd893fb3b61b467f66f1a4ae3ee5408aaeb48aa35dcf4e
reqId: REQ-354
testPath: docs/cases/drivers/pv-criteria-ids.mjs
---

REQ-354 (R-2 panel-owner-view): правка критериев требования сохраняет id каждой неизменённой строки, новая строка получает свободный id в стиле записи, а id удалённой строки не достаётся новой.
