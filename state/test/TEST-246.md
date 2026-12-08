---
id: TEST-246
kind: test
title: kartochka-trebovaniya-ne-obrezana-sprava-na-uzkom-okne-izmerenie
status: verified
revision: 5
createdAt: 2026-12-08T13:35:20.157Z
updatedAt: 2026-12-08T13:38:02.588Z
authorRole: tester
caseId: kartochka-trebovaniya-ne-obrezana-sprava-na-uzkom-okne-izmer
command: "node docs/cases/drivers/pv-requirement-card-width.mjs"
evidenceRefs: [mxeqsvll-hl570-1:red:fail, mxeqtu67-q267r-1:red:fail, mxequl7a-e7qv5-1:green:pass]
frozenHash: c4d36dc2052d99d878c8cab20211f1dc8809af45eea9878c3ecaefe649c1bf10
reqId: R-3
testPath: docs/cases/drivers/pv-requirement-card-width.mjs
---

Владелец видит карточку требования и весь её текст целиком: на узком окне строки переносятся, правый край не обрезан и горизонтальной прокрутки нет.
