---
id: TASK-644
kind: task
title: "B5-RERUN Перепрогон кейсов B5 после правки таскборда"
status: cancelled
revision: 6
createdAt: 2026-12-03T18:47:55.966Z
updatedAt: 2026-12-03T18:51:41.605Z
boardId: task-mx7wqixu-ztcz8a
chore: true
choreReason: "Кейсы B5 устарели после правки taskboard в B6-FIX: нужен перепрогон на текущем дереве, привязать их к задаче BACKEND нельзя."
nonScope: ["Продуктовый код не менять", "Живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [W-1]
role: TESTER
scope: [docs/cases/, tests/]
---

Перепрогнать три кейса B5 на текущем дереве, чтобы они перестали быть stale.

1. `docs/cases/drivers/t-live-b5.mjs` на текущем дереве — по прогону на каждый из трёх кейсов (AC-1, AC-2, AC-3).
2. Записать через `case_run`, статус verified, drift null.
3. `case_gate` по B5 — stale нет, покрытие AC-1..AC-3.

Ответ: id прогонов, статус кейсов, вывод case_gate.
