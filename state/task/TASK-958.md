---
id: TASK-958
kind: task
title: "Переупаковать плагины и запушить дерево"
status: active
revision: 4
createdAt: 2026-12-08T12:51:44.654Z
updatedAt: 2026-12-08T12:52:00.724Z
boardId: task-mxep7pek-bk72t7
chore: true
choreReason: "Публикация текущего дерева и переупаковка двух плагинов по просьбе владельца; нового требования не реализует."
nonScope: ["Не перезапускать и не обновлять :3080; не менять профиль, записи анализа и state/; не переписывать чужие файлы; не делать git checkout/reset/clean."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [plugins/project-state/, plugins/project-state-panel/]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: active
---

Опубликовать текущее состояние репозитория: переупаковать project-state и project-state-panel (check-portability до зелёного), прогнать check-documentation (exit 0), закоммитить всё рабочее дерево фактическим сообщением, запушить (при gnutls — HTTP/1.1/1.0), проверить git ls-remote origin HEAD. Не перезапускать :3080.
