---
id: TEST-058
kind: test
title: "H02: перенос старого проекта сохраняет идентификаторы, ссылки и историю"
status: verified
revision: 7
createdAt: 2026-12-16T14:55:43.014Z
updatedAt: 2026-12-22T15:08:48.266Z
authorRole: tester
caseId: h02-perenos-starogo-proekta-sokhranyaet-identifikatory-ssylk
command: "node docs/cases/h02-model/transition.mjs"
evidenceRefs: [mxq9gxyb-j8gk8-1:red:fail, mxq9h5yp-ciipu-1:green:pass, mxq9rdj2-5cqfw-1:green:pass, mxymaxqv-fi8dw-1:green:pass, mxyu9sy2-mvtyi-1:green:pass]
frozenHash: 6a5bcf6e6bb4e4223c6a0a727e9466dd8eeb61d12a4121b484946f04751a03d1
reqId: R-H02
testPath: docs/cases/h02-model/transition.mjs
---

R-H02 AC-1: перенос старого проекта на копии сохраняет идентификаторы, ссылки и историю; повтор не дублирует записи, события и ревизии; возврат восстанавливает файлы и историю. R-H02 AC-2: повтор и возврат проверены на копии. Покрывает критерий задачи H02 AC-1.
