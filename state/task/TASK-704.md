---
id: TASK-704
kind: task
title: "Вернуть объявление контроля в кейс TEST-065"
status: cancelled
revision: 6
createdAt: 2026-12-04T16:13:22.349Z
updatedAt: 2026-12-04T16:19:48.294Z
boardId: task-mx96nkqm-ep0zj2
chore: true
choreReason: "Тестировщик снял с кейса TEST-065 объявление контрольного прогона, решив, что чистый отказ продукта требует пустого контроля; код это опровергает (test-cases.mjs:1218–1219, runner.mjs:216). Поле — часть заявления кейса, его надо вернуть; правка одной записи, без прогонов."
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/matritsa-pokrytiya-trebovanie-bez-keysa-nerazreshimye-ssylki.json]
---

Вернуть в кейс `matritsa-pokrytiya-trebovanie-bez-keysa-nerazreshimye-ssylki` (TEST-065) объявление контрольного прогона `b11-matrix-missing`, которое было снято перед записью отказа.

Почему это правка записи, а не перепрогон: `plugins/test-cases/test-cases.mjs:1217–1221` берёт контроль из аргумента или из поля кейса; строка 1218–1219 прямо говорит, что отказу прежнего продукта контроль не нужен. `plugins/test-cases/lib/runner.mjs:216` не передаёт `CASE_NEGATIVE_CONTROL` драйверу, когда `redSource` = `wrong-product`. Значит поле не мешало чистому отказу и его снятие было лишним.

Шаги:
1. `case_get` кейса — зафиксировать текущую revision (ожидается 23) и что `negativeControl` отсутствует.
2. `case_update` с `expectedRevision` из шага 1 и `negativeControl: "b11-matrix-missing"`; ничего больше не менять.
3. `case_get` снова: `status` должен остаться `verified`, `lastVerified.runId` = `mx96l9j5-d445e-1`, `redFirst.runId` = `mx96k5cz-9hr6g-1`, `negativeControl` = `b11-matrix-missing`, revision увеличилась на 1.
4. `case_gate` по задаче `task-mx8umwpl-gcqwpz` — blockers пусты.

Верни в задачу: revision до и после, status, обе ссылки на прогоны, вывод `case_gate`. Если `case_update` отказал или снял verified — назови код и ничего не восстанавливай повторно.
