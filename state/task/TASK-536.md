---
id: TASK-536
kind: task
title: "Батч: поиск решений"
status: active
revision: 2
createdAt: 2026-11-29T12:29:21.523Z
updatedAt: 2026-11-29T12:29:21.807Z
boardId: task-mx1tg93j-oxj33y
chore: true
choreReason: "Правка поиска и сбоя завершённых инициатив готова: нужна сборка панели, коммит и push."
nonScope: ["Не менять project-state.", "Не останавливать серверы."]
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

Собери и закоммить правку поиска решений. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: что установлено сейчас и что встанет после перезапуска рабочего сервера. Верни: коммит, версия и sha256, коды verify и push, план.
