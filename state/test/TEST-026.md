---
id: TEST-026
kind: test
title: "План связывает пункты с требованиями, кейсами и задачами, две выгрузки совпадают побайтно"
status: verified
revision: 10
createdAt: 2026-12-15T13:10:34.049Z
updatedAt: 2026-12-16T09:39:11.060Z
authorRole: tester
caseId: plan-svyazyvaet-punkty-s-trebovaniyami-keysami-i-zadachami-d
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzm47-3u1kq-1:green:pass, mxoq0hr0-1vzok-1:red:fail, mxoq17ii-0p8es-1:green:pass, mxpwjotk-gc3zs-1:green:pass, mxpxf9zq-ygx3q-1:red:fail, mxpxhxpi-il1a0-1:green:pass, mxpxpgyn-uor31-1:red:fail, mxpxuv6s-6wmil-1:green:pass]
frozenHash: de22b33a59f6c6b5ad5e43a7741787568b3ce00ab0e75c0fe3818dd2c2ac746a
reqId: R-PLAN
testPath: tests/cases/requirements-batch.test.mjs
---

Пункт плана — сущность журнала, которую пишет владелец; проекция плана связывает пункты с требованиями, кейсами и исполняющими задачами и даёт одинаковый вывод на неизменном входе (R-PLAN).
