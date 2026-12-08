---
id: TEST-237
kind: test
title: redaktor-ne-perekryvaet-pole-na-1499-i-1280
status: verified
revision: 7
createdAt: 2026-12-07T11:29:39.156Z
updatedAt: 2026-12-08T11:19:34.221Z
authorRole: tester
caseId: redaktor-ne-perekryvaet-pole-na-1499-i-1280
command: "node docs/cases/drivers/pv-requirement-layout.mjs"
evidenceRefs: [mxd6ue7e-7ttga-1:green:pass, mxd6x0w0-z4c3k-1:red:fail, mxd6zjx4-anjxb-1:red:fail, mxd70hte-z7e3x-1:green:pass, mxelkimd-i40qk-1:green:pass, mxelx3fh-unhi6-1:green:pass]
frozenHash: 01d5b4f143be73804f694687d334d2a1d564f3e627794e793bb24d8dddd25b0e
reqId: REQ-357
testPath: docs/cases/drivers/pv-requirement-layout.mjs
---

REQ-357 (R-3 panel-owner-view): экран требования и плана не перекрывает список и не обрезает поля на окне 1499×1126 и 1280 px; длинное содержимое прокручивается внутри своей области.
