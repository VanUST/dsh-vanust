---
id: TEST-244
kind: test
title: tri-sostoyaniya-panel-protiv-coverage-i-zapisi
status: failing
revision: 2
createdAt: 2026-12-08T13:17:54.178Z
updatedAt: 2026-12-08T13:18:03.182Z
authorRole: tester
caseId: tri-sostoyaniya-panel-protiv-coverage-i-zapisi
command: "node docs/cases/drivers/pv-three-states-coverage.mjs"
evidenceRefs: [mxeq5i2y-n04tr-1:green:fail]
frozenHash: 911d94d4cb0d7635768013b5ba2a7a02cea892f47df95feca38d207c90bb338d
reqId: R-1
testPath: docs/cases/drivers/pv-three-states-coverage.mjs
---

R-1/R-2: панель показывает доказательство требования из coverage.json; для трёх состояний — недоступный материал прогона, изменённый критерий (потеря действующего покрытия), отсутствие сведений о сборке — панель и чтение без клиента должны говорить то же, что запись, и не выдавать «доказано» без основания.
