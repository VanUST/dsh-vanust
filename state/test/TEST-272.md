---
id: TEST-272
kind: test
title: posle-sokhraneniya-keysa-knopki-vozvrashchayutsya
status: unverified
revision: 1
createdAt: 2026-12-09T16:06:44.179Z
updatedAt: 2026-12-09T16:06:44.179Z
authorRole: ux
caseId: posle-sokhraneniya-keysa-knopki-vozvrashchayutsya
command: "node docs/cases/drivers/mc-real.mjs"
evidenceRefs: []
frozenHash: 73d568927929a276d17463a2ca357aedb699a3b838b96835ae6858ac2bdfae37
reqId: R-3
testPath: docs/cases/drivers/mc-real.mjs
---

После успешного сохранения кейса форма закрывается, блок кейса снова показывает Edit case и Delete case, а удаление идёт двумя шагами: причина, deprecate с ревизией, затем remove с ревизией.
