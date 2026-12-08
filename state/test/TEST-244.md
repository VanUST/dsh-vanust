---
id: TEST-244
kind: test
title: tri-sostoyaniya-panel-protiv-coverage-i-zapisi
status: verified
revision: 13
createdAt: 2026-12-08T13:17:54.178Z
updatedAt: 2026-12-08T14:54:45.402Z
authorRole: tester
caseId: tri-sostoyaniya-panel-protiv-coverage-i-zapisi
command: "node docs/cases/drivers/pv-three-states-coverage.mjs"
evidenceRefs: [mxeq5i2y-n04tr-1:green:fail, mxesl4vx-344ty-1:red:fail, mxesm0a3-rewqk-1:green:pass, mxesov94-4wkt4-1:green:pass, mxesx699-n16sj-1:red:fail, mxesxr3u-1xi0a-1:green:pass, mxetc8if-pkvel-1:red:fail, mxetdk1o-4k58h-1:green:pass, mxetl7j3-sffcr-1:green:pass]
frozenHash: 911d94d4cb0d7635768013b5ba2a7a02cea892f47df95feca38d207c90bb338d
reqId: R-1
testPath: docs/cases/drivers/pv-three-states-coverage.mjs
---

R-1/R-2: панель показывает доказательство требования из coverage.json; для трёх состояний — недоступный материал прогона, изменённый критерий (потеря действующего покрытия), отсутствие сведений о сборке — панель и чтение без клиента должны говорить то же, что запись, и не выдавать «доказано» без основания.
