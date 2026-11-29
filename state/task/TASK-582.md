---
id: TASK-582
kind: task
title: "Собрать панель после второй атаки"
status: active
revision: 2
createdAt: 2026-11-29T18:04:42.014Z
updatedAt: 2026-11-29T18:04:42.690Z
boardId: task-mx25fh7a-2k3ee8
chore: true
choreReason: "Панель правилась после последней сборки (шесть стадий, одна метрика, сообщения пустой инициативы, удаление мёртвого блока) — пакет и коммит нужны для живого экрана."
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

Собери и закоммить панель после второй атаки критика: шесть стадий в шапке, одна метрика N/M, три сообщения пустой инициативы, удалённый мёртвый блок. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
