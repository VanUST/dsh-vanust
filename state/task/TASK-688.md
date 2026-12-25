---
id: TASK-688
kind: task
title: "R-H28 — BACKEND: правило не дублируется при следующем изменении"
status: done
revision: 8
createdAt: 2026-12-23T10:10:09.462Z
updatedAt: 2026-12-23T10:44:45.047Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды), результат кейса R-H28 и что не проверено."
    done: false
boardId: task-mxzz1ki9-rum86b
nonScope: ["Не менять project-state, panel, profile, docs, state и :3080; не выводить секреты", "Не вводить второй журнал; не ослаблять проверки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H28
reqIds: [R-H28]
resultEvidence: ["node docs/cases/h21-r28/check.mjs -> exit 0, rules 5", "node --test plugins/test-cases/test/*.test.mjs -> 109 pass", "node --test plugins/orchestrator/test/*.test.mjs -> 139 pass", "case_gate task-mxzz1ki9-rum86b -> blockers []"]
resultSummary: "R-H28 реализован: бриф рискованной задачи выводит ruleOwner/freeDecisionBounds/doNotDuplicate/negativeExample; auditRuleCopies читает файлы и отклоняет вторую копию с path/line; reviewTargetBlock требует цену, новые сущности/зависимости, что удалить, малые обратимые шаги и мнение до объяснения; postAcceptanceDefect даёт причину и кейс. Кейс r-h28... verified rev5, red mxzz7q6m-udtp6-1, green mxzzj1in-jygqm-1."
role: BACKEND
scope: [plugins/orchestrator/, plugins/test-cases/, plugins/analysis/]
---

Реализовать R-H28 по критериям: (AC-1) до реализации бриф рискованной задачи называет владельца правила, границы свободного решения, что нельзя дублировать и формально работающий неприемлемый пример; (AC-2) однозначное ограничение проверяется автоматически там, где это оправдано; проверка падает при появлении второй копии правила, а не только при неверных данных; (AC-3) ревью называет стоимость следующего похожего изменения, новые сущности и зависимости и что удалить; (AC-4) работа делится на небольшие независимо проверяемые обратимые изменения; для рискованного изменения проверяющий сначала формирует мнение по требованиям и результату, затем читает объяснение исполнителя; (AC-5) дефект после приёмки получает разбор причины пропуска и воспроизводимый кейс. Исследовать текущие plugins/orchestrator (orch-brief/review), plugins/test-cases, plugins/analysis: что уже есть, чего не хватает, и реализовать недостающее без второго журнала и без ломки контрактов. Независимый кейс пишет TESTER (docs/cases/h21-r28/, связан с этой задачей). Вернуть diff, команды/вывод/коды, что не проверено; не менять project-state, panel, profile, docs, state и :3080.
