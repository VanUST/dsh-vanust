---
id: TASK-704
kind: task
title: "R-H25 — TESTER: независимый кейс неблокирующего подтверждения"
status: review
revision: 9
createdAt: 2026-12-23T12:41:04.903Z
updatedAt: 2026-12-23T13:15:52.183Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, linkedTaskId, вердикт, case_gate и что не проверено."
    done: false
boardId: task-my04fojq-9pvbjl
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный красный; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H25
reqIds: [R-H25]
role: TESTER
scope: [docs/cases/h25-panel/, docs/cases/]
---

Написать независимый кейс R-H25 в docs/cases/h25-panel/ и связать с task-task-my04fkqs-hc2qh5 (BACKEND). AC-1: при задержке ответа на подтверждение черновика 3 секунды владелец открывает другое требование и меняет фильтр без перезагрузки страницы; после ответа панель сохраняет выбор. AC-2: повторное нажатие по той же строке не дублирует запись; при отказе панель показывает причину у исходного требования и не отмечает его подтверждённым. Проверять наблюдаемое поведение панели/публичный путь, не только код; использовать временный кандидат/фикстуру, не :3080; красный — на прошлой версии/копии (например /tmp/h09-red-tree или копия до правки) по поведению, не по импорту. Записать кейс через case_record, coveredCriterionIds AC-1..AC-2, reqId R-H25, linkedTaskId task-task-my04fkqs-hc2qh5; измерить red и green; вердикт на green с taskId task-task-my04fkqs-hc2qh5. Если сейчас не проходит — вернуть наименьший воспроизводимый отказ; ложный зелёный не записывать. Не менять продукт, profile, state, analysis, :3080; временные файлы в /tmp. Вернуть red/green runId, вывод/коды, revision/status, вердикт, case_gate и что не проверено.
