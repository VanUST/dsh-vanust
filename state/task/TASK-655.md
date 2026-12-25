---
id: TASK-655
kind: task
title: "H11/T1-fix — BACKEND: агент пересматривает прогноз решения"
status: done
revision: 9
createdAt: 2026-12-22T13:58:58.685Z
updatedAt: 2026-12-24T10:41:02.448Z
acceptance:
  - text: "Названы diff, тесты, результат кейса R-H41 (команды/вывод/коды) и что не проверено."
    done: false
boardId: task-mxyrs0vq-2kkmpa
nonScope: ["Не менять project-state, taskboard, panel, profile, state и :3080; не выводить секреты", "Не ослаблять владельческую защиту остальных полей решения"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H41
reqIds: [R-H41]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [plugins/analysis/]
---

По дефекту из TASK-654: в plugins/analysis агент не может пересмотреть forecast/falsification существующего решения — upsert с by:"agent" возвращает owner_confirm_required, хотя AGENT_DECISION_KEYS разрешает forecast/falsification. Исправить ownerAuthorshipMoved (или проверку авторства решения) так, чтобы изменение только forecast/falsification агентом проходило, а изменение остальных полей решения по-прежнему требовало владельца; сохранить проверки и историю decisionChanges (before/after, причина). Добавить тест на пересмотр прогноза решения агентом и отказ на изменение решения владельцем; прогнать тесты analysis и кейс R-H41 (node docs/cases/h18-h11/forecast.mjs) после исправления; вернуть diff, команды/вывод/коды и что не проверено. Не менять product-state, taskboard, panel, profile, state и :3080; не выводить секреты.
