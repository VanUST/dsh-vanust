---
id: TASK-572
kind: task
title: "Собрать панель с навигатором"
status: active
revision: 2
createdAt: 2026-11-29T17:21:38.263Z
updatedAt: 2026-11-29T17:21:38.454Z
boardId: task-mx23w4s9-lbenun
chore: true
choreReason: "Панель переделана в две области — нужно собрать пакет и закоммитить, чтобы владелец увидел новый экран."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить новую вкладку плана с навигатором. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
