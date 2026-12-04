---
id: TASK-076
kind: task
title: "D3 Установить собранное из дерева без перезапуска"
status: done
revision: 5
createdAt: 2026-12-03T20:41:52.893Z
updatedAt: 2026-12-04T08:03:21.617Z
boardId: task-mx80t1lx-snu5x2
chore: true
choreReason: "Работающий сервер на старых сборках: отказ закрытия пришёл от установленной 0.1.29, исправление уже в дереве; нужен apply без перезапуска."
nonScope: ["Перезапускать сервер — это делает владелец", "Менять код", "Трогать чужие сессии"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --check до: drift.reason=kit-changed, plan [install-plugins], 4 плагина к установке", "kit-update --apply → exit 0, 82 367 мс, actions write-launcher/write-profile-files/write-rules/patch-harness-identity/install-plugins/sync-mcp-servers", "kit-update --check после → drift: null, plan: [], applied: [] (oracle, exit 0)", "Версии: analysis 0.1.29→0.1.31, orchestrator 0.1.109→0.1.112, taskboard 0.1.113→0.1.115, test-cases 0.1.50→0.1.51; profileHash 28e07775…", "reports/d2/D3-DEPLOY.txt и логи d3-before/apply/after"]
resultSummary: "Собранное из дерева установлено в живой дом без перезапуска: четыре плагина обновлены (analysis 0.1.31, orchestrator 0.1.112, taskboard 0.1.115, test-cases 0.1.51), установка сведена — `--check` даёт drift null, plan [], applied []; запускатор перезаписан с теми же байтами. Работающий процесс остаётся на прежнем составе до перезапуска владельцем — это видимое расхождение из 5 позиций."
role: DEVOPS
scope: [scripts/kit-update.mjs]
---

Установить в живой дом собранное из дерева и доказать сведение.

1. Снимок до: `node scripts/kit-update.mjs --check --json`.
2. `node scripts/kit-update.mjs --apply`.
3. Снимок после: `--check --json` → ожидается `drift: null`, `plan: []`.
4. Назвать версии до и после (ожидаются analysis 0.1.31, orchestrator 0.1.112, taskboard 0.1.115, test-cases 0.1.51, project-state 0.1.40, panel 0.1.83).
5. Сервер НЕ перезапускать — это делает владелец; в отчёте команда для него и что проверить после.

Ответ: версии, вывод `--check` до и после, команда владельцу. Верни сводку в задачу.
