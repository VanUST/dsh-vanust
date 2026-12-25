---
id: TEST-062
kind: test
title: "H03: версии и итог владельца — старый просмотр и смена сборки не переносят приёмку"
status: verified
revision: 28
createdAt: 2026-12-16T15:22:32.912Z
updatedAt: 2026-12-22T11:31:12.438Z
authorRole: tester
caseId: h03-versii-i-itog-vladeltsa-staryy-prosmotr-i-smena-sborki-n
command: "node docs/cases/h03-consent/versions.mjs"
evidenceRefs: [mxqahvw7-gnjw3-1:red:fail, mxqai09c-kw3bh-1:green:pass, mxt0s5bm-p0bd5-1:red:fail, mxt0sayc-nn63t-1:green:pass, mxt16vas-e97bk-1:green:pass, mxt1t954-5u4ra-1:red:fail, mxt1tedh-az50i-1:green:pass, mxt2r2jy-vdg0i-1:red:fail, mxt2r7cq-dafif-1:green:pass, mxt3he4y-5wm5b-1:green:pass, mxt3v5wt-cmxzm-1:red:fail, mxt3vay9-me6vh-1:green:pass, mxt405fy-u0sno-1:red:fail, mxt40a9o-t6vz3-1:green:pass, mxt4bck4-dhfkn-1:red:fail, mxt4bhi5-qbt15-1:green:pass, mxymbug4-0zisn-1:green:pass, mxymhvv1-hfjzm-1:red:fail, mxymhyzi-4i7oz-1:green:pass]
frozenHash: bd791bb4a449bd1cbee47c6ce270f35f7e60b1c0dc556aba7568d63c7de84abf
reqId: R-H06
testPath: docs/cases/h03-consent/versions.mjs
---

R-H05 AC-1/AC-2: устаревший просмотр не записывает изменения, повторный приём не возрождает отклонённое и не удаляет отсутствующее. R-H06 AC-1/AC-2: прогоны и одобрение архитектора не означают приёмку владельцем; изменение сборки или согласованного объёма исключает перенос приёмки, старая запись сохраняется. R-H24 AC-2: согласованное и реализованное различимы, действующее описание меняется вместе с реализацией. Покрывает критерий задачи H03 AC-2.
