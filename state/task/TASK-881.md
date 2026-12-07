---
id: TASK-881
kind: task
title: "Доступность строки задачи: доступное имя совпадает с видимым текстом"
status: done
revision: 6
createdAt: 2026-12-06T19:55:53.387Z
updatedAt: 2026-12-06T20:11:49.189Z
boardId: task-mxc9h5k2-wy87jj
chore: true
choreReason: "axe-core нашёл serious-нарушение на каждой строке списка задач (label-content-name-mismatch, 879 узлов): aria-label строки не содержит видимый текст."
owner:
  kind: agent
  label: UX/UI
preset: ux
resultEvidence: ["axe: 0 нарушений (было 881 узел)", "96/96 тестов, exit 0", "Скриншоты строки и списка до/после на 1499/1280/900"]
resultSummary: "Нарушение доступности исправлено: имя строки совпадает с видимым текстом, колонки переставлены в порядок чтения, objective вынесен отдельной строкой."
role: UX/UI
scope: [plugins/taskboard/client.js]
---

Исправить доступность списка задач: у каждой строки aria-label не совпадает с видимым текстом (axe: label-content-name-mismatch, serious, 879 узлов).

Сделай:
1. Приведи aria-label к правилу «видимый текст входит в доступное имя»: имя начинается с задачи и статуса, затем роль, требование, прогресс, обновление — в порядке экрана.
2. Не теряй маршрут модели в имени; не дублируй текст, который кнопка читает и так.
3. Проверь axe-core на списке после правки: label-content-name-mismatch быть не должно; приведи вывод.
4. node --test "plugins/taskboard/test/*.test.mjs" — приведи код возврата.
5. Снимок строки до/после приложи.

Правки только в plugins/taskboard/client.js и его тестах; сервер не перезапускать.
