---
id: TASK-587
kind: task
title: "Собрать панель с правкой переполнения"
status: active
revision: 2
createdAt: 2026-11-30T08:07:02.830Z
updatedAt: 2026-11-30T08:07:03.292Z
boardId: task-mx2zirrz-etdo82
chore: true
choreReason: "Найдена и устранена причина внутреннего переполнения панели; нужен пакет и коммит, чтобы правка дошла до живого сервера."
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

Собери и закоммить панель с правкой переполнения (nowrap-абзац .ps-meta больше не держит минимум 532 px), балансом колонок и токеном дорожки. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
