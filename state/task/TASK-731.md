---
id: TASK-731
kind: task
title: "R-H32 — BACKEND: панель показывает пять ситуаций и решение владельцу"
status: done
revision: 10
createdAt: 2026-12-24T09:52:28.481Z
updatedAt: 2026-12-24T10:43:00.359Z
acceptance:
  - text: "Названы diff, прогон tests панели и кейса h31-r32, что именно показывает панель, и что не проверено."
    done: false
boardId: task-my1duobz-x6g1i4
nonScope: ["Не менять кейс R-H32 и его ожидания", "Не менять profile, state, analysis и :3080"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H32
reqIds: [R-H32]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [plugins/project-state-panel/]
---

Доработать plugins/project-state-panel/src/owner-status.mjs и пересобрать client.js, чтобы ownerAnswers закрывал R-H32 AC-1/AC-2: (1) показывать отсутствие прогресса при активной задаче с активным исполнителем, если задача давно не обновлялась (например updatedAt старше 1 часа) — явный сигнал no progress в ответе; (2) показывать уже сохранённый полезный результат (task.result.summary/evidence) при активной/остановленной задаче как early completion/полезный результат; (3) давать ответ о дефекте после успешной приёмки: если есть violated requirements — перечислить, иначе явно «No defect after acceptance is recorded»; (4) в ответе владельцу перечислять варианты решения (continue, stop, reduce, return / продолжить, остановить, сократить, вернуть) хотя бы когда решение ожидается или ресурсы не записаны; (5) spent/finish при отсутствии данных говорить «Not recorded», не «Not measured» (честное отсутствие записи), не выдумывать значения. Сохранить существующие ответы и контракт ownerAnswers. Пересобрать client.js через build-client.mjs. Проверить tests project-state-panel и кейс docs/cases/h31-r32/check.mjs (сейчас exit 1). Не менять product вне панели, profile, state, analysis, :3080. Вернуть diff, команды/вывод/коды, что не проверено.
