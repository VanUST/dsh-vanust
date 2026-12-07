---
id: TASK-882
kind: task
title: "Перепрогон кейса маршрута после правок таскборда"
status: done
revision: 5
createdAt: 2026-12-06T20:00:07.194Z
updatedAt: 2026-12-06T20:19:30.296Z
boardId: task-mxc9more-gvmiaw
nonScope: ["Продуктовый код и кейс не менять", "Сервер не перезапускать", "Другие кейсы не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-358]
resultEvidence: ["Перепрогон: node docs/cases/drivers/tb-route-line.mjs — 5/5, exit 0", "Новый прогон mxc9nauj-am3kn-1 записан, поверхность 8c99fe44, кейс verified"]
resultSummary: "Кейс маршрута перепрогнан на текущих байтах и записан; evidence_drift снят свежим измерением."
role: TESTER
scope: [docs/cases/]
---

Перепрогнать кейс маршрута модели на текущем дереве и записать прогон, чтобы доказательство R-4 можно было принять.

Сделай:
1. Прогони `node docs/cases/drivers/tb-route-line.mjs` (cwd — корень дерева) и приведи вывод с числом проверок и кодом возврата.
2. Запиши прогон через case_run как green для кейса stroka-zadachi-pokazyvaet-model-i-byudzhet-iz-zagolovka-zapr (redSource не нужен: красный уже есть в истории).
3. Назови новый runId и итоговый статус кейса; покажи case_gate.
4. Если драйвер падает — верни дефект с командой и выводом, ничего не подделывай.
