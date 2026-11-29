---
id: TASK-576
kind: task
title: "Собрать панель: сортировка и читаемость"
status: active
revision: 2
createdAt: 2026-11-29T17:43:57.350Z
updatedAt: 2026-11-29T17:43:57.933Z
boardId: task-mx24oth8-rlez9d
chore: true
choreReason: "Три раунда правок панели (навигатор, сортировка, читаемость) лежат только в исходнике: нужен пакет и коммит, чтобы владелец увидел их живьём."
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

Собери и закоммить последние правки вкладки плана: навигатор, сортировка, читаемость строки, ориентация. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
