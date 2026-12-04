---
id: TASK-078
kind: task
title: "W2-CASE Один прогон на четыре критерия W-2"
status: done
revision: 6
createdAt: 2026-12-03T20:49:32.484Z
updatedAt: 2026-12-04T09:54:11.425Z
boardId: task-mx812vzw-rybevx
chore: true
choreReason: "W-2 — последнее требование волны 3 без кейса на все четыре критерия; части реализованы (B7, B17, B18, B19, B20), их надо свести в один прогон."
nonScope: ["Продуктовый код не менять", "Требования не править", "Сервер не перезапускать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["node scripts/accept-task.mjs --id task-mx812vzw-rybevx"]
resultSummary: "W-2 accepted by installed build"
role: TESTER
scope: [docs/cases/, tests/w2/]
---

Один кейс на требование W-2, покрывающий все четыре критерия.

1. Драйвер сводит проверки из `t-live-b17`, `t-live-b18`, `t-live-b19` и `tests/w2/class-close` в один прогон, называющий AC-1..AC-4.
2. Красный на версии до правки; если правки из разных коммитов — назвать это и сохранить оба красных.
3. Кейс записать с полным покрытием AC-1..AC-4 и привязкой к закрываемой задаче.

Ответ: id кейса, зелёный и красный прогоны, покрытие. Верни сводку в задачу.
