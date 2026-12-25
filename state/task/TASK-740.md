---
id: TASK-740
kind: task
title: "REQ-006 — TESTER: независимый кейс роли архитектора"
status: done
revision: 9
createdAt: 2026-12-24T11:15:38.486Z
updatedAt: 2026-12-24T11:18:43.391Z
acceptance:
  - text: "Названы caseId, red/green runId, покрытие REQ-006, вердикт и case_gate, либо точная причина, почему кейс невозможен."
    done: false
boardId: task-my1gto11-p2r5ko
chore: true
choreReason: "Проверка исправления Harness по черновику REQ-006; задача-проверка, продукт не меняет."
nonScope: ["Не менять продукт, profile, state, analysis и :3080", "Не записывать ложное покрытие; временные файлы только /tmp"]
owner:
  kind: agent
  label: TESTER
  sessionId: 0032aa95-da6c-4fdd-8d3c-895c856c1a80
preset: tester
resultEvidence: ["node docs/cases/h32-req006/check.mjs -> exit 0", "case_gate taskId task-my1gib57-b7foz6 -> ok true"]
resultSummary: "Создан и измерен независимый кейс REQ-006: только architect пишет семь полей плана и decisions; backend/orchestrator → owner_only_field; текст требования, owner basis и approvals запрещены архитектору. Red my1gwjq4-8xrz0-1, green my1gwlfu-qn5dc-1; case_gate без блокеров."
role: TESTER
scope: [docs/cases/, plugins/analysis/]
sessions:
  - sessionId: 0032aa95-da6c-4fdd-8d3c-895c856c1a80
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-22T14:33:47.035Z
---

Создать и измерить независимый автоматический кейс для REQ-006: только роль архитектора может записывать поля плана title, requestedSolution, businessOutcome, process, architecture, sizing и decisions; backend/orchestrator получают owner_only_field; текст требований, основание и согласования остаются за владельцем. Красный на /tmp/h09-red-tree, зелёный на текущем дереве/установленном analysis 0.1.101. Записать кейс с reqId REQ-006, linkedTaskId task-my1gib57-b7foz6, вердикт REQ-006, case_gate.
