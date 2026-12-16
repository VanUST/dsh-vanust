---
id: TEST-030
kind: test
title: "Повторный разбор документа ничего не добавляет, а в записях нет следа документа"
status: verified
revision: 10
createdAt: 2026-12-15T13:10:55.401Z
updatedAt: 2026-12-16T09:38:53.746Z
authorRole: tester
caseId: povtornyy-razbor-dokumenta-nichego-ne-dobavlyaet-a-v-zapisya
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzo7l-xwowb-1:green:pass, mxoq0k0v-tcp58-1:red:fail, mxoq19hp-asqab-1:green:pass, mxpwjqss-w3q3x-1:green:pass, mxpxe76r-1lle3-1:red:fail, mxpxhhoq-0mnmi-1:green:pass, mxpxp6dt-vttbm-1:red:fail, mxpxuhxo-7x2ma-1:green:pass]
frozenHash: f78ee5fb022f29034522bba20bb48017254c6e7436796fccc8b5fad1ed243e26
reqId: R-INTAKE
testPath: tests/cases/requirements-batch.test.mjs
---

Брошенный или вставленный документ разбирается в пункты плана, требования и кейсы, показывается предпросмотром и фиксируется идемпотентно; в сохранённых сущностях нет пути, хеша или фрагмента документа (R-INTAKE).
