---
id: TASK-738
kind: task
title: "Harness — архитектор заполняет поля плана и решения"
status: done
revision: 5
createdAt: 2026-12-24T11:06:48.757Z
updatedAt: 2026-12-24T11:18:24.815Z
acceptance:
  - text: "Архитектор пишет title/requestedSolution/businessOutcome/process/architecture/sizing/decisions; backend и orchestrator получают owner_only_field."
    done: false
  - text: "Текст требований, основание и согласования по-прежнему только у владельца."
    done: false
  - text: "Тесты analysis проходят; красный/зелёный проверены на реальном вызове роли."
    done: false
boardId: task-my1gib57-b7foz6
nonScope: ["Не менять поведение владельца через панель", "Не разрешать другим ролям запись полей плана", "Не менять autolabel_pipeline и его запись"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-006]
resultEvidence: ["node --test plugins/analysis/test/*.test.mjs -> 112 pass, 0 fail", "node --test plugins/analysis/test/verdict-authority.test.mjs -> 3 pass, включая architect role tool test", "analysis 0.1.101 установлен; patch-merge test на установленном пакете -> 14 pass"]
resultSummary: "Только роль архитектора теперь может записывать поля плана (title, requestedSolution, businessOutcome, process, architecture, sizing) и decisions; остальные агентские роли получают owner_only_field. Роль берётся из сессии (presetOf), а не из патча. Текст требований, основание, согласования и согласие остались владельцу."
role: BACKEND
scope: [plugins/analysis/]
---

Разрешить только роли архитектора записывать в запись анализа поля плана (title, requestedSolution, businessOutcome, process, architecture, sizing) и массив decisions. Остальные агентские роли по-прежнему получают owner_only_field; текст требований, основание и согласования остаются за владельцем. Обновить проверку роли в analysis_upsert/service, описание инструмента, схему и тесты. Проверить, что архитектор может записать семь полей и решение, а backend/orchestrator не может.
