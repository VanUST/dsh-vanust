---
id: TASK-991
kind: task
title: "Тесты панели под статичное окно"
status: review
revision: 4
createdAt: 2026-12-08T16:48:43.402Z
updatedAt: 2026-12-08T16:50:10.594Z
acceptance:
  - text: "Три красных теста панели переписаны под новое поведение: одно чтение проекций при открытии, без опроса счётчиков, без перечитывания при смене статуса; они проверяют именно это."
    done: false
  - text: "node --test plugins/project-state-panel/test/*.test.mjs → 67/67, exit 0."
    done: false
  - text: "Продукт (client.js) не менялся; менялись только тесты."
    done: false
boardId: task-mxexo7jb-vs0ekd
chore: true
choreReason: "Три теста панели проверяют убранный опрос и потому красные; их надо привести к новому поведению."
nonScope: ["Не менять client.js, службы, state/ и :3080."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
preset: backend
reqIds: [R-1]
role: BACKEND
scope: [plugins/project-state-panel/test/]
sessions:
  - sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Переписать три теста панели под новое поведение: одно чтение проекций при открытии, без опроса счётчиков и без перечитывания при смене статуса; набор 67/67.
