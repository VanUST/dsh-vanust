---
id: TEST-324
kind: test
title: "H07: история требований и плана сохраняет прежние значения, дату и причину"
status: verified
revision: 9
createdAt: 2026-12-22T16:24:08.548Z
updatedAt: 2026-12-23T12:19:27.683Z
authorRole: tester
caseId: h07-istoriya-trebovaniy-i-plana-sokhranyaet-prezhnie-znachen
command: "node docs/cases/h07-panel/history.mjs"
evidenceRefs: [mxywzrli-8yu15-1:red:fail, mxyx1y7l-nat4w-1:green:pass, mxyxmh8y-pkh8r-1:green:pass, my02pd1d-zjh5l-1:green:fail, my02zy4i-f1m73-1:green:fail, my037dk9-wsepn-1:green:pass, my03iudz-hs8kz-1:green:fail, my03nqip-ayfsu-1:green:pass]
frozenHash: 4687b6fff0e3617c272daddcf2c01c8b253803cf61f412c6e1745ac18c584100
reqId: R-H33
testPath: docs/cases/h07-panel/history.mjs
---

R-H33 AC-1 и AC-2: история изменений плана и требований показывает прежнее содержание, дату и причину каждого изменения; старые значения доступны рядом с текущими, история не удаляется.
