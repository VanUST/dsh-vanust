---
id: TEST-247
kind: test
title: r6-granitsa-klassa-moment-sozdaniya
status: verified
revision: 5
createdAt: 2026-12-08T14:10:59.211Z
updatedAt: 2026-12-08T14:17:59.296Z
authorRole: tester
caseId: r6-granitsa-klassa-moment-sozdaniya
command: "node docs/cases/drivers/r6-class-boundary-at-creation.mjs"
evidenceRefs: [mxes2ftb-hpixo-1:red:fail, mxes31gs-p1h6g-1:green:pass, mxesach3-x7sq3-1:green:pass]
frozenHash: 3154f8f405caab58a0fae2a2b5c5ad880afb16e3af4579e3bde500d095a6f420
reqId: R-6
testPath: docs/cases/drivers/r6-class-boundary-at-creation.mjs
---

R-6: класс изменения задачи считается по объявленному scope и по файлам, грязным на момент создания задачи: чужие правки до создания не меняют оценку, изменения после создания — часть diff задачи; правка вне scope поднимает класс; пустой scope даёт названный отказ.
