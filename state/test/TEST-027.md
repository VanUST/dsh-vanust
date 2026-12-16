---
id: TEST-027
kind: test
title: "Заголовок модуля объявляет требования и проверку, журнал доказательств ведёт только библиотека кейсов"
status: verified
revision: 10
createdAt: 2026-12-15T13:10:37.952Z
updatedAt: 2026-12-16T09:38:32.887Z
authorRole: tester
caseId: zagolovok-modulya-obyavlyaet-trebovaniya-i-proverku-zhurnal
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzqff-loarc-1:green:pass, mxoq0m7h-lqpuj-1:red:fail, mxoq1biq-nihbx-1:green:pass, mxpwk3jo-n1x31-1:green:pass, mxpxdspv-r3ren-1:red:fail, mxpxggxc-s4aik-1:green:pass, mxpxosnz-ih3t3-1:red:fail, mxpxttj2-987u7-1:green:pass]
frozenHash: 668242c5d5a51b2d5e1cc8b835265b50565d9b7e363172e6bcf7ad6fc0e538b5
reqId: R-CHAIN
testPath: tests/cases/requirements-batch.test.mjs
---

Каждый модуль объявляет в заголовке, какие требования он обслуживает (ACCEPTS) и какой проверкой доказан (PROOF); журнал доказательств пишет только библиотека кейсов; правила по путям выбираются conformanceFor; проверка при записи сначала предупреждает, а отказывает только по точным итоговым данным (R-CHAIN).
