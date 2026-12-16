---
id: TEST-031
kind: test
title: "Бриф несёт выдержку правил из области задачи не длиннее 1200 байт"
status: verified
revision: 10
createdAt: 2026-12-15T13:11:02.489Z
updatedAt: 2026-12-16T09:38:18.988Z
authorRole: tester
caseId: brif-neset-vyderzhku-pravil-iz-oblasti-zadachi-ne-dlinnee-12
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzsiw-dhgan-1:green:pass, mxoq0o2m-qknw8-1:red:fail, mxoq1dnz-7xbjv-1:green:pass, mxpwi88p-dd1lh-1:green:pass, mxpxdqgr-jduir-1:red:fail, mxpxgepv-vl568-1:green:pass, mxpxoqgf-s9hvt-1:red:fail, mxpxtj12-369wz-1:green:pass]
frozenHash: 01046cb18295bf8b977b16310ce29616556ff33c2f9703006d789db381eb9ad3
reqId: R-BRIEFCTX
testPath: tests/cases/requirements-batch.test.mjs
---

Бриф делегирования несёт выдержку правил только из области задачи: одна строка §7 и необязательная секция до 1200 байт, без копий в промптах; равные области дают одинаковые байты (R-BRIEFCTX).
