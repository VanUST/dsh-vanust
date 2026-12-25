---
id: TASK-684
kind: task
title: "H09-fix — BACKEND: критические ограничения в цели ревью и требование файла/строки"
status: review
revision: 6
createdAt: 2026-12-22T17:10:13.679Z
updatedAt: 2026-12-23T10:07:17.347Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды), результат кейса R-H09 и что не проверено."
    done: false
boardId: task-mxyylyi6-ey7piq
nonScope: ["Не менять project-state, panel, profile, docs, state и :3080; не выводить секреты", "Не менять существующие контракты ломающе"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H09
reqIds: [R-H09]
role: BACKEND
scope: [plugins/orchestrator/]
---

По отчёту TESTER TASK-683: в plugins/orchestrator/lib/orch-brief.mjs reviewTargetBlock не передаёт критические ограничения задачи (владелец правила, запрет дублирования, формально работающий неприемлемый пример) и не требует назвать файл и строку дублированного правила. Исправить: (1) reviewTargetBlock выводит критические ограничения задачи из брифа/задачи (constraints/stopReasons или явные поля), включая владельца правила и запрет дублирования; (2) цель ревью требует при обнаружении дублирования назвать файл и строку; (3) бриф сохраняет обязательные ограничения пункта и условия возврата; (4) не ломать существующие вызовы renderBrief/reviewTargetBlock и тесты. Прогнать набор orchestrator и существующий кейс docs/cases/h09-brief/check.mjs (сейчас падает на ac2-review-sees-critical-rule-and-names-file-line) — должен пройти; вернуть diff, команды/вывод/коды и что не проверено. Не менять project-state, panel, profile, docs, state и :3080.
