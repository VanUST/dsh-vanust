---
id: TASK-297
kind: task
title: "Подсказка строки: запуск на задаче и старт сессии"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:06.093Z
updatedAt: 2026-12-15T12:03:06.093Z
acceptance:
  - text: "Строка задачи и карточка показывают в подсказке обе отметки: «Current run started X · session started Y»; при отсутствии sessionStartedAt — прежняя подсказка без ошибки."
    done: false
  - text: "Ячейка и бейдж не меняют формат (working · N min / awaiting acceptance · N min); окно статично, строки не двигаются."
    done: false
  - text: "Панельные тесты 72/72; службы не трогались; данные берутся из /taskboard {op:'runs'}."
    done: false
boardId: task-mxhjz3v6-o9bgy1
chore: true
choreReason: "Владелец: подсказка строки должна называть обе отметки — запуск на задаче и старт сессии."
nonScope: ["Не менять службы, данные, :3080, стенды."]
owner:
  kind: agent
  label: UX/UI
  sessionId: f5afc128-4ece-424f-91e2-19665085cae5
preset: ux
role: UX/UI
scope: [plugins/project-state-panel/client.js]
sessions:
  - sessionId: f5afc128-4ece-424f-91e2-19665085cae5
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Показать в подсказке строки и карточки обе отметки — старт текущего запуска на задаче и старт сессии; ячейка не меняет формат.
