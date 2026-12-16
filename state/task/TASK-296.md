---
id: TASK-296
kind: task
title: "Обе отметки времени: запуск на задаче и старт сессии"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:05.995Z
updatedAt: 2026-12-15T12:03:05.995Z
acceptance:
  - text: "Read-op /taskboard {op:'runs'} отдаёт по каждой сессии обе отметки: startedAt текущего запуска на задаче и sessionStartedAt — когда создана сама сессия; endedAt и state остаются."
    done: false
  - text: "Время создания сессии доступно: ядро состояния отдаёт его в sessionList (сейчас остаются только sessionId/label/role/status), без слома существующих читателей."
    done: false
  - text: "Тесты таскборда и ядра зелёные; новый тест красный на прежнем коде; панель не менялась."
    done: false
boardId: task-mxhjyzts-ofhorm
chore: true
choreReason: "Владелец: строка задачи показывает запуск на задаче, но не возраст сессии; из-за этого отчёты и строка противоречат друг другу."
nonScope: ["Не менять панель, службы анализа, кейсы, данные, :3080, стенды."]
owner:
  kind: agent
  label: BACKEND
  sessionId: df90e0b7-ade9-4cd5-8969-2a1212d73be1
preset: backend
reqId: REQ-372
reqIds: [REQ-372]
role: BACKEND
scope: [plugins/taskboard/, plugins/project-state/lib/core.mjs]
sessions:
  - sessionId: df90e0b7-ade9-4cd5-8969-2a1212d73be1
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Отдавать в /taskboard {op:'runs'} обе отметки — старт текущего запуска на задаче и создание сессии, — и не терять createdAt сессии в ядре; тесты зелёные, новые красные на прежнем коде.
