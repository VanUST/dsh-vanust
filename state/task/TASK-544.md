---
id: TASK-544
kind: task
title: "Батч: обход, автогенерация видов, правило уровня"
status: active
revision: 2
createdAt: 2026-11-29T12:49:08.937Z
updatedAt: 2026-11-29T12:49:09.236Z
boardId: task-mx1u5p9f-w5fgu8
chore: true
choreReason: "Накопился батч: закрытие обхода через состояние, автогенерация видов, правка политики уровня проверки; нужен перепак и коммит."
nonScope: ["Не менять код по существу.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/taskboard/package.json, plugins/orchestrator/package.json]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить накопленный батч. Сначала проверь разбор orchestrator.mjs и прогони наборы (project-state, taskboard, orchestrator); при красном — стоп с точным местом. Затем подними версии project-state, taskboard и orchestrator, пересобери пакеты, удали прежние tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: что установлено и что встанет после перезапуска. Верни: разбор orchestrator.mjs, коды наборов, коммит, версии и sha256, коды verify и push, план.
