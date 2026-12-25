---
id: TEST-059
kind: test
title: "H02: разделы, порядок и зависимости без дублей; цикл показан; пустой план пуст"
status: verified
revision: 10
createdAt: 2026-12-16T14:55:47.873Z
updatedAt: 2026-12-22T15:08:49.750Z
authorRole: tester
caseId: h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan
command: "node docs/cases/h02-model/model.mjs"
evidenceRefs: [mxq9h004-0dtfa-1:red:fail, mxq9hard-nd5by-1:green:pass, mxq9rir9-krk4t-1:green:pass, mxymgodg-pya6l-1:green:pass, mxymmd82-bbw8v-1:red:fail, mxymmfpt-fup3q-1:green:pass, mxyu9xu3-3roei-1:green:pass]
frozenHash: 7f7902a92561ee3b96a35f100bc109152153f5f580b8349a7565aa15740662ae
reqId: R-H07
testPath: docs/cases/h02-model/model.mjs
---

R-H07 AC-1: при 5 и 50 требованиях связанные записи не дублируются; R-H07 AC-2: цикл зависимостей показан, отсутствие пунктов не выдаётся за один большой пункт; R-H07 AC-3: владелец видит путь от замысла (инициативы) к смысловым разделам и пунктам исполнения, 5 и 50 требований читаются без дублирования связанных записей. R-H02 AC-2: раздел — производное объединение по section, order отдельно от dependsOn. Покрывает критерий задачи H02 AC-2.
