---
id: TEST-221
kind: test
title: "Первая отрисовка панели: не растёт с историей, режимы и счётчики целы"
status: verified
revision: 6
createdAt: 2026-12-06T11:12:09.795Z
updatedAt: 2026-12-06T14:23:44.422Z
authorRole: tester
caseId: pervaya-otrisovka-paneli-ne-rastet-s-istoriey-rezhimy-i-sche
command: "node docs/cases/drivers/t-accept-panel-first-paint.mjs"
evidenceRefs: [mxbqs361-umjmr-1:green:pass, mxbqs8uf-ywelo-1:red:fail, mxbqseie-4tmrn-1:green:pass, mxbt63xh-sppev-1:green:pass, mxbxmat4-qknmb-1:green:pass]
frozenHash: ad7f3fd31c1a5717b7786b1592c5508c12204911d26e6abc197822e15ceac5e6
reqId: REQ-351
testPath: docs/cases/drivers/t-accept-panel-first-paint.mjs
---

panel-performance R-1: владелец открывает панель состояния на длинной истории без многосекундной задержки; клиент читает и рисует только то, что показывает, а время первой отрисовки не растёт линейно с числом задач и записей; требования, доска, тесты, расхождение, счётчики и скрытие chore-задач работают как раньше. Один прогон покрывает P-AC-1, P-AC-2, P-AC-3.
