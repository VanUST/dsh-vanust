---
id: TASK-081
kind: task
title: "D5 Установить baseline-правку в живой дом"
status: cancelled
revision: 5
createdAt: 2026-12-04T08:06:47.185Z
updatedAt: 2026-12-04T08:53:43.980Z
boardId: task-mx8p9u2y-4pmur3
chore: true
choreReason: "B20 выпустила taskboard 0.1.119 с baseline; без установки и перезапуска закрытие всё ещё считает чужие файлы своими."
nonScope: ["Перезапускать сервер — это делает владелец", "Менять код", "Трогать чужие сессии"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [scripts/kit-update.mjs]
---

Установить в живой дом собранное из дерева (taskboard 0.1.119 и всё, что ещё отстаёт).

1. Снимок до: `node scripts/kit-update.mjs --check --json`.
2. `node scripts/kit-update.mjs --apply`.
3. Снимок после: `--check --json` → `drift: null`, `plan: []`.
4. Назвать версии до и после.
5. Сервер НЕ перезапускать — это делает владелец; в отчёте команда для него.

Ответ: версии, вывод `--check` до и после, команда владельцу. Верни сводку в задачу.
