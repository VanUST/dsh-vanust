---
id: TASK-575
kind: task
title: "Qwen-архитектор — согласовать план исправления сбоев harness"
status: review
revision: 7
createdAt: 2026-12-21T12:16:43.571Z
updatedAt: 2026-12-21T13:05:13.410Z
acceptance:
  - text: "Архитектор Qwen4-Max high оценил все четыре сбоя с file:line, назвал корень, предложил пункт плана/требования, приоритет, acceptance и проверки; ничего не изменено."
    done: false
boardId: task-mxx8oiw7-pvkp0r
chore: true
choreReason: "Согласование плана исправления сбоев harness с архитектором по запросу владельца."
nonScope: ["Не менять файлы, план, запись анализа, state; не читать docs/cases (занято TESTER)", "Не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["docs/ARCHITECTURE.md — только чтение", "HARNESS-PLAN.md — только чтение", "docs/analysis/harness-evolution.json — только чтение", "plugins/taskboard/ — только чтение", "plugins/orchestrator/ — только чтение", "plugins/project-state-panel/ — только чтение"]
---

По прямому запросу владельца согласовать с постоянным архитектором добавление исправлений сбоев harness в план. Факты владельца: (1) дочерние сессии TESTER пропадают без закрывающего сообщения: задача остаётся active, в state executor session unavailable, returnedMessage false, stopReason null; оркестратор не получает события завершения, только task_wait обрывается; случаи TASK-489/491/493/495 (13/28/3.6 мин; браузер закрылся, accept_all.json 8 PASS/7 FAIL с Target page/context/browser closed); нужен явный reconcile. (2) task_wait на 600 с теряет результат: tool call aborted / tool call interrupted after recorded but no result durably recorded; сессия исчезает в то же время; неясно, обрывает ли task_wait сессию. (3) маршрут openai-codex/gpt-6.3-astra в TASK-483/484 упал в deepseek-flash (probe-fallback, provider-unavailable), хотя codex_signin_status дважды authorized/configured; после слов владельца «АСТРА доступна» TASK-485 прошёл на gpt-6.3-astra; проверка доступности и credential расходятся; нужен отказ/явное подтверждение, а не тихая подмена. (4) task_update при изменении только scope требует human {what,why,status,fromYou}; task_create отклоняет идентификаторы без пояснения (human_identifier_unglossed, напр. case_run). Верни: корень каждого сбоя (кто владелец, где доказательство), какие требования/пункт плана добавить (новый пункт или расширение H04/H05/H07), приоритет, acceptance и проверки, что не трогать; только чтение, ничего не меняй. Подтверди, что отвечаешь на Qwen4-Max high.
