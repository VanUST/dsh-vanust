---
id: TASK-692
kind: task
title: "R-H61 — TESTER: независимый кейс терминала архитектора и PTC у всех пресетов"
status: cancelled
revision: 7
createdAt: 2026-12-23T10:27:05.849Z
updatedAt: 2026-12-24T10:49:21.044Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, linkedTaskId task-mxzz54pp-o2e521, coveredCriterionIds и что не проверено."
    done: false
boardId: task-mxzzndcy-913yxk
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не подгонять кейс под реализацию; не перезапускать :3080"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H61
reqIds: [R-H61]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h23-r61/, docs/cases/]
---

Написать независимый кейс R-H61 в docs/cases/h23-r61/ и связать его с задачей реализации task-mxzz54pp-o2e521; coveredCriterionIds — критерии R-H61 из docs/analysis/harness-evolution.json (AC-1: пресет архитектора содержит терминал и инструкция не запрещает команды; AC-2: все пресеты, включая standard, по умолчанию работают в режиме PTC; AC-3: откат и живой :3080 не перезапускаются). Проверить фактическую композицию профиля: загруженный профиль web на временном DSH_HOME/профиле, все 14 пресетов (standard, ptc, minimal, cordis, orchestrator, architect, ux, presenter, backend, devops, research, gatherer, tester, docs) имеют исполнитель PTC, architect имеет инструмент терминала (tool-bash/tool-pwsh) и его persona не запрещает команды; один скоуп не получает два исполнителя. Измерить wrong-product red на прошлой версии профиля (копия до изменения, например git base f447a0fd или предыдущая версия profile/cordis.patch.yml) и green на текущем дереве; red должен падать на поведении (например, standard/orchestrator получают native исполнитель, architect не имеет терминала), а не на импорте/подготовке. Не менять продукт, profile, state, analysis и :3080; временные файлы только /tmp. Записать через case_record с failsWhen/trigger/oracle/realism и критериями; если что-то не проходит — вернуть наименьший воспроизводимый отказ, не записывать ложный вердикт. Вернуть red/green runId, вывод/коды, revision/status, linkedTaskId, coveredCriterionIds и что не проверено.
