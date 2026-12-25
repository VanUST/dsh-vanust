---
id: TASK-652
kind: task
title: "H11/T3 — UX: ответы владельцу из проекции без заглушек"
status: done
revision: 7
createdAt: 2026-12-22T13:39:40.417Z
updatedAt: 2026-12-24T10:40:45.584Z
acceptance:
  - text: "Названы diff, тесты/сборка (команды/вывод/коды) и что не проверено."
    done: false
boardId: task-mxyr35d4-km72hf
nonScope: ["Не менять project-state, orchestrator, taskboard, profile, docs, state и :3080; не выводить секреты", "Не считать отсутствие данных нулём"]
owner:
  kind: agent
  label: UX/UI
  sessionId: fa5191a5-d351-42a5-a0c9-cb52ba7ebd17
preset: ux
reqIds: [R-H31]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: UX/UI
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: fa5191a5-d351-42a5-a0c9-cb52ba7ebd17
    label: UX/UI
    role: UX/UI
    status: sleeping
    createdAt: 2026-12-21T17:19:14.226Z
---

По H11/T3 (панель владельца): в plugins/project-state-panel/src/owner-status.mjs и связанных файлах панели показывать ответы владельца из проекции состояния (оценка, предел, факт, отсутствие данных — явно «не измерено»), убрать жёстко заданные «неизвестно» там, где проекция уже содержит значение; не дублировать вычисление факта/предела в панели, использовать существующие поля projection; сохранить поведение при отсутствии данных. Добавить/обновить тесты панели; собрать client.js если нужно; вернуть diff, команды/вывод/коды и что не проверено. Не менять project-state (ядро), orchestrator, taskboard, profile, docs, state и :3080; не выводить секреты.
