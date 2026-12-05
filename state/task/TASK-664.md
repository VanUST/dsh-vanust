---
id: TASK-664
kind: task
title: "D2 Развёртывание собранных пакетов без перезапуска"
status: done
revision: 7
createdAt: 2026-12-03T20:06:40.005Z
updatedAt: 2026-12-03T20:41:53.038Z
boardId: task-mx7zjrz8-yknp0z
chore: true
choreReason: "D2 — второе развёртывание: собранные пакеты волн 1–3 и исполнения не установлены в живой дом; финальная приёмка владельца идёт по установленному состоянию."
nonScope: ["Перезапускать сервер — это делает владелец", "Менять код", "Трогать чужие сессии"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply → exit 0, actions write-launcher, write-profile-files, write-rules, patch-harness-identity, install-plugins, sync-mcp-servers", "kit-update --check --json после → drift: null, plan: [], applied: [] (было drift.reason=kit-changed, 7 изменений)", "Версии: analysis 0.1.26→0.1.29, orchestrator 0.1.103→0.1.109, project-state 0.1.37→0.1.40, panel 0.1.79→0.1.83, taskboard 0.1.111→0.1.113, test-cases 0.1.47→0.1.50; profileHash 2f4d8640…", "reports/d2/D2-DEPLOY.txt и логи d2-before/apply/after"]
resultSummary: "D2 выполнено без перезапуска: собранные пакеты установлены в живой дом (шесть плагинов и профиль), установка сведена — `--check` показывает drift null, plan [], applied []; запускатор перезаписан с теми же байтами. Работающий процесс остаётся на прежнем составе до перезапуска владельцем — это и есть честно видимое расхождение."
role: DEVOPS
scope: [scripts/kit-update.mjs, reports/d2/]
---

Развернуть собранные пакеты в живой дом и доказать расхождение до и после.

1. Снять снимок «до»: `node scripts/kit-update.mjs --check --json` и состав установленного (`~/.dsh`), версии плагинов.
2. Установить собранное: `node scripts/kit-update.mjs --apply` (включает запускатор) — пакеты analysis, taskboard, orchestrator, project-state, state-feed, panel, test-cases, cases.
3. Снять снимок «после»: `--check --json` (ожидается отсутствие дрейфа) и `drift` в проекции; назвать версии, которые изменились.
4. НЕ перезапускать сервер: перезапуск делает владелец, иначе умрут все сессии. В отчёте — точная команда для него и что будет проверено после.

Ответ: какие версии были и стали, вывод `--check` до и после, команда для владельца. Верни сводку в задачу.
