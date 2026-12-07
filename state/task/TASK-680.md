---
id: TASK-680
kind: task
title: "D4 Установить B21 в живой дом без перезапуска"
status: cancelled
revision: 5
createdAt: 2026-12-04T08:03:21.478Z
updatedAt: 2026-12-04T08:53:43.900Z
boardId: task-mx8p5f6m-2t0ryk
chore: true
choreReason: "B21 выпустила test-cases 0.1.52 и analysis 0.1.32; без установки и перезапуска записи кейсов не получат coveredCriterionIds, и долг не закроется."
nonScope: ["Перезапускать сервер — это делает владелец", "Менять код", "Трогать чужие сессии"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [scripts/kit-update.mjs]
---

Установить в живой дом собранное из дерева.

1. Снимок до: `node scripts/kit-update.mjs --check --json`.
2. `node scripts/kit-update.mjs --apply`.
3. Снимок после: `--check --json` → `drift: null`, `plan: []`.
4. Назвать версии до и после (ожидаются test-cases 0.1.52, analysis 0.1.32, taskboard 0.1.118, orchestrator 0.1.113).
5. Сервер НЕ перезапускать — это делает владелец; в отчёте команда для него.

Ответ: версии, вывод `--check` до и после, команда владельцу. Верни сводку в задачу.
