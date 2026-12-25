---
id: TASK-651
kind: task
title: "H11/T2 — BACKEND: остановка по пределу и четыре варианта владельцу"
status: done
revision: 8
createdAt: 2026-12-22T13:39:33.716Z
updatedAt: 2026-12-22T14:05:48.647Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды) и что не проверено."
    done: false
boardId: task-mxyr3267-p3m3kc
nonScope: ["Не менять project-state-panel, project-state, profile, docs, state и :3080; не выводить секреты", "Не вводить новое хранилище и денежный предел без измерения"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H31]
resultEvidence: ["node --test plugins/orchestrator/test/limit-reached.test.mjs -> tests 2 pass 2 fail 0", "node --test plugins/orchestrator/test/*.test.mjs -> 137 pass; taskboard 152 pass; project-state 93 pass", "case h11-r-h31-... verified rev8, covered AC-1..AC-5; red mxyrzls3-zsvuz-1, green mxyrzq5y-za927-1", "analysis_intake prove R-H31 -> proven"]
resultSummary: "При достижении предела оркестратор через task_stop/planId останавливает только задачи пункта и их транзитивные зависимости; независимые остаются активными; владелец получает четыре варианта; причина/история пишутся в задачи. Тесты orchestrator 137/137, taskboard 152/152, project-state 93/93; независимый кейс R-H31 verified rev8 покрывает AC-1..AC-5; R-H31 доказан."
role: BACKEND
scope: [plugins/orchestrator/, plugins/taskboard/]
---

По H11/T2 и R-H31 AC-4: при достижении предела времени/затрат затронутая работа не продолжается автоматически; оркестратор через существующие task_stop/task_pause останавливает только затронутую работу (зависимые задачи), не трогая независимую разрешённую и срочную; владельцу показываются четыре варианта: продолжить с пересмотренной оценкой, сократить до минимального полезного результата, остановить с сохранением доступного результата, вернуться к предыдущему состоянию если возможно. Использовать существующие записи/projection/события, не вводить новое хранилище; не менять денежный предел без измерения. Добавить тесты: предел достигнут → затронутые не активны, независимые продолжаются, четыре варианта сформированы, причина/история сохранены. Запустить тесты orchestrator/taskboard/project-state; вернуть diff, команды/вывод/коды и что не проверено. Не менять profile, panel, docs, state и :3080; не выводить секреты.
