---
id: TASK-815
kind: task
title: "Панель состояния: первая отрисовка не должна расти с длиной истории"
status: done
revision: 5
createdAt: 2026-12-06T10:26:59.872Z
updatedAt: 2026-12-06T14:40:59.499Z
acceptance:
  - text: "Назван измеренный горячий путь первой отрисовки панели на текущем дереве (814 задач, 12 записей анализа) с командой замера и числами до правки."
    done: false
  - text: "После правки тот же замер даёт заметно меньшее время; числа до и после приведены в одной таблице."
    done: false
  - text: "Число чтений файлов сущностей и байт на первую отрисовку не растёт линейно с числом задач (показано на замере или счётчиком чтений)."
    done: false
  - text: "node --test plugins/project-state-panel/test/*.test.mjs зелёный; режимы требований, доски, тестов и расхождения, счётчики и скрытие chore-задач работают."
    done: false
  - text: "Форма state/views/ и код plugins/project-state/ не изменены; если без смены контракта не обойтись — возвращён design_problem, а не сделан второй источник."
    done: false
boardId: task-mxbp57og-ulsp7q
nonScope: ["plugins/project-state/ — форма проекций и ядро состояния", "plugins/analysis/, plugins/taskboard/, plugins/orchestrator/ — другие исполнители", "state/ и docs/analysis/ — записи журнала", "Развёртывание и перезапуск сервера"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8d82dd36-9d2f-4710-b6b8-8ee381b14477
preset: backend
reqIds: [REQ-351]
resultEvidence: ["Замер bench/first-paint.mjs: 50,4 мс / 15 последовательных раундов до правки, 31,9 мс / 2 раунда после; 0 чтений файлов сущностей в обоих", "case_run pervaya-otrisovka-paneli-ne-rastet-s-istoriey-rezhimy-i-sche, run mxbxmat4-qknmb-1: exit 0, 6/6, P-AC-1..3, verified rev 6 (32 мс против 50,3 мс; 2 раунда против 15)", "node --test plugins/project-state-panel/test/*.test.mjs: 40/40"]
resultSummary: "Первая отрисовка панели перестала ждать две фазы подряд: записи анализа читаются параллельно, эффект стартует с первого монтирования. Замер 32 мс против 50,3 мс, 2 раунда против 15; файлы сущностей на первом экране не читаются."
role: BACKEND
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: 8d82dd36-9d2f-4710-b6b8-8ee381b14477
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Найти измерением, что делает первую отрисовку панели состояния медленной на длинной истории, и устранить это минимальной правкой внутри плагина панели. Сейчас на этой машине в state/views/index.json около 814 задач и 12 записей анализа; задержка растёт с историей. Замер до и после — обязательная часть результата. Панель должна читать и рисовать только то, что показывает первый экран, а подробности загружать по запросу, не меняя форму проекций и не вводя второй источник данных.
