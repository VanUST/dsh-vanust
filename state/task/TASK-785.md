---
id: TASK-785
kind: task
title: "Хеш поверхности: каталог компонента как дерево файлов"
status: cancelled
revision: 5
createdAt: 2026-12-05T19:08:31.206Z
updatedAt: 2026-12-05T19:11:48.573Z
boardId: task-mxascfzk-9gdpr9
nonScope: ["plugins/test-cases/lib/surface.mjs — правило не меняется", "docs/cases/ — кейс B-1 обновит TESTER отдельной задачей", "state/, .dsh/, профиль — не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-331]
role: BACKEND
scope: [plugins/test-cases/lib/schema.mjs, tests/w3/surface.test.mjs]
---

Исполнить ARCH-SURFACE-1: хеш поверхности кейса должен считать каталог компонента деревом файлов, чтобы правка plugins/analysis/store.mjs или plugins/project-state/lib/views.mjs переводила кейс в stale. Сегодня fileHash читает один файл и на каталоге возвращает null, поэтому изменение компонента не видно.
