---
id: TEST-080
kind: test
title: "H13: сводный прогон независимых кейсов R-H52–R-H55 покрывает AC-1..AC-4"
status: verified
revision: 8
createdAt: 2026-12-21T15:20:08.401Z
updatedAt: 2026-12-21T15:25:50.622Z
authorRole: tester
caseId: h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet
command: "node docs/cases/h13-reliability/acceptance-suite.mjs"
evidenceRefs: [mxxf8ycv-xr5f4-1:red:fail, mxxf94o6-imr5g-1:green:pass, mxxfahuw-uedjq-1:red:fail, mxxfalm8-ruz4v-1:green:pass, mxxfftth-oaija-1:green:pass]
frozenHash: 0ca13defdbc411c2ef568621bdbef276b2c534ede277f2eeb075c2d5e70c4882
reqId: R-H52
testPath: docs/cases/h13-reliability/acceptance-suite.mjs
---

H13 (ARCH-H-23), критерии задачи AC-1..AC-4: независимые драйверы R-H52, R-H53 (сохранение результата и живой task_wait), R-H54 и R-H55 измеряют свои критерии через публичные модули продукта и проходят на текущих исходниках.
