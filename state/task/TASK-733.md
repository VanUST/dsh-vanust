---
id: TASK-733
kind: task
title: "H12 — BACKEND: сохранить старые чаты оркестратора"
status: done
revision: 9
createdAt: 2026-12-24T09:59:24.899Z
updatedAt: 2026-12-24T10:43:36.247Z
acceptance:
  - text: "Названы diff, наличие skill/ask у архитектора и старого оркестратора, блокировка ask у child, проверки и что не проверено."
    done: false
boardId: task-my1e3mk5-csyicb
nonScope: ["Не менять DSH, :3080, state, analysis, docs", "Не менять поведение дочернего оркестратора, кроме запрета ask"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 524f8d3e-4ea5-4cae-b154-f535480bcf4e
preset: backend
reqId: R-H47
reqIds: [R-H47]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [profile/cordis.patch.yml]
sessions:
  - sessionId: 524f8d3e-4ea5-4cae-b154-f535480bcf4e
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-22T14:41:51.740Z
---

Исправить регрессию: при переносе человеческих инструментов архитектору из preset-orchestrator и allow-list оркестратора удалены skill-filesystem, tool-skill, tool-ask-user, skill и ask_user_question. Это ломает старые чаты на корневом оркестраторе (ARCH-H-2, R-H46 AC-5, R-H47 AC-5): они теряют навыки и вопрос человеку. Вернуть эти инструменты пресету orchestrator и allow-list orchestrator; оставить их у архитектора; дочерний оркестратор по-прежнему не должен задавать вопрос человеку (guard ask_user_question/политика), а skill у него допустим или запретить иначе, без поломки старых чатов. Проверить эффективный профиль: архитектор имеет skill/ask; старый корневой orchestrator имеет skill/ask; дочерний orchestrator ask заблокирован guard; check-preset-configs/tool-families/tool-surface/orchestrator tests. Не менять DSH, :3080, state, analysis, docs. Вернуть diff, команды/вывод/коды, что не проверено.
