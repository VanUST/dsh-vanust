---
id: TASK-694
kind: task
title: "H10-gaps — BACKEND: предел, зависимые при блокере и обнаружение потерянного раздела"
status: done
revision: 10
createdAt: 2026-12-23T10:40:35.250Z
updatedAt: 2026-12-23T12:30:21.655Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды), проверка трёх сценариев и что не проверено."
    done: false
boardId: task-my004pr2-bvksmk
nonScope: ["Не менять profile, docs, state, analysis и :3080; не выводить секреты", "Не ослаблять проверки и не подменять наблюдаемое поведение фиктивными флагами"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H10, R-H31, R-H43]
resultEvidence: ["node docs/cases/h24-h10-gaps/r10.mjs -> exit 0 (core blocked, dependent blocked, independent active)", "node docs/cases/h24-h10-gaps/r31.mjs -> exit 0 (automatic enforcePlanLimits, options 4)", "node docs/cases/h24-h10-gaps/r43.mjs -> exit 0 (prework promiseReviewOf, missing Documents details right)", "node --test plugins/orchestrator/test/*.test.mjs -> 139 pass; taskboard 152 pass; project-state-panel 109 pass", "analysis_intake prove R-H10/R-H31/R-H43 -> rev 226 proven"]
resultSummary: "Исправлены три пробела перед H10: taskboard останавливает активные зависимые при блокировке ядра; orch-limit.enforcePlanLimits проверяет предел автоматически и даёт четыре варианта владельцу; orch-brief.promiseReviewOf встроен в путь делегирования до работы. Новые кейсы h24-h10-gaps и полные старые кейсы зелёные; R-H10, R-H31, R-H43 доказаны на rev 226."
role: BACKEND
scope: [plugins/orchestrator/, plugins/taskboard/, plugins/project-state/, plugins/project-state-panel/]
---

Исправить три провала живой проверки перед H10 (R-H10, R-H31, R-H43): (1) H11/R-H31 AC-4: при достижении предела затронутая работа не продолжается автоматически; проверка предела должна срабатывать в работе, а не только через ручной task_stop; зависимые пункты останавливаются, независимые и срочные идут; владелец в Owner status интерфейса получает четыре варианта — продолжить с пересмотренной оценкой, сократить до минимального полезного результата, остановить с сохранением доступного результата, вернуться к предыдущему состоянию, если возможно. Наименьший случай: PLAN-011 с timeLimit.demoDate в прошлом — в Owner status нет четырёх вариантов, в plugins/orchestrator/lib нет чтения timeLimit и limitReached вызывается только вручную. (2) R-H10 AC-1: уже активный зависимый пункт должен останавливаться при блокере; сейчас node /tmp/h10-blocker.mjs даёт dependent active. Найти место в taskboard, где блокировка ядра должна останавливать/переводить зависимые, не трогая независимые. (3) R-H43 AC-2: убранный из брифа раздел должен обнаруживаться до реализации автоматически, а не только функцией auditPromise; сейчас в plugins/orchestrator нет вызова auditPromise/чтения первоисточников. Встроить проверку в путь делегирования/приёмки до работы. Прочитать существующие функции (plugins/orchestrator/lib/orch-limit.mjs, plugins/test-cases/lib/promise-audit.mjs, taskboard dependency service, panel Owner status) и устранить причину в правильном владельце, без дублирования правил. Добавить/обновить тесты, прогнать затронутые наборы; не менять profile, docs, state, analysis и :3080. Вернуть diff, команды/вывод/коды и что не проверено. Независимые кейсы пишет TESTER (docs/cases/h24-h10-gaps/).
