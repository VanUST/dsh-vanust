---
id: TASK-732
kind: task
title: "H12 — BACKEND: человеческие навыки и вопросы архитектору"
status: done
revision: 10
createdAt: 2026-12-24T09:57:26.084Z
updatedAt: 2026-12-24T10:43:18.724Z
acceptance:
  - text: "Названы diff, эффективный профиль root architect с skill/ask, отсутствие у child, проверки и что не проверено."
    done: false
boardId: task-my1e13dj-m6ig3k
nonScope: ["Не менять DSH, :3080, state, analysis, docs; не выводить секреты", "Не менять поведение оркестратора кроме разрешений"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H47
reqIds: [R-H47]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [profile/cordis.patch.yml]
---

R-H47 AC-2: перенести человеческие инструменты/навыки корневому архитектору. Добавить в preset-architect (profile/cordis.patch.yml) skill-filesystem, tool-skill и tool-ask-user; в tool-families.families.architect allow-list добавить skill, ask_user_question (и при необходимости необходимые человеческие инструменты). Сохранить существующие ограничения (архитектор не раздаёт задачи; дочерний оркестратор не спрашивает человека). Проверить эффективную композицию/загрузку: у root architect доступны skill и ask_user_question, дочерний оркестратор их не получает; старые инструменты не сломаны; check-preset-configs/tool-family proofs. Не менять DSH, :3080, state, analysis, docs; не выводить секреты. Вернуть diff, команды/вывод/коды, что не проверено.
