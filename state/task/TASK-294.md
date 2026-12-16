---
id: TASK-294
kind: task
title: "Применить профиль: браузер у критика и MATRIX"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:05.805Z
updatedAt: 2026-12-15T12:03:05.805Z
acceptance:
  - text: "kit-update --apply --no-tools --keep-model-config выполнен: профиль web получил profile/cordis.patch.yml с браузером у критика и новой строкой MATRIX; --check после — drift null."
    done: false
  - text: "В собранном профиле семья критика содержит mcp__playwright__*, инструкция критика содержит строку про воспроизведение интерфейса; аудит и бюджет прогнаны после установки и успешны."
    done: false
  - text: ":3080 не перезапускался; названо, что для живой сессии нужен перезапуск владельца; стенды и данные не тронуты."
    done: false
boardId: task-mxhj63oe-ud6y87
chore: true
choreReason: "Владелец просит применить профиль сразу: правки критика и MATRIX лежат в ките, живой сервер их ещё не видит."
nonScope: ["Не менять репозиторий, данные, :3080, стенды."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [profile/cordis.patch.yml]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Применить профиль с браузером у критика и новой строкой MATRIX, доказать установку (allow.critic, инструкция, drift null) и назвать перезапуск.
