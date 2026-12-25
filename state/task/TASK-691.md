---
id: TASK-691
kind: task
title: "R-H61 — DOCS: обновить описание пресетов"
status: done
revision: 6
createdAt: 2026-12-23T10:23:39.095Z
updatedAt: 2026-12-24T10:30:31.812Z
acceptance:
  - text: "Названы diff, проверки check-documentation и check-role-table, вывод/коды и что не проверено."
    done: false
boardId: task-mxzzixlk-5dvkk8
nonScope: ["Не менять profile, plugins, state, analysis, cases и :3080", "Не менять несвязанные разделы документации"]
owner:
  kind: agent
  label: DOCS
  sessionId: 548c948b-b8e5-42bd-afca-4c5a09552a0f
preset: docs
reqId: R-H61
reqIds: [R-H61]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DOCS
scope: [docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md]
sessions:
  - sessionId: 548c948b-b8e5-42bd-afca-4c5a09552a0f
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-22T14:34:04.326Z
---

В docs/GUIDE.md (§4 «Roles and presets», строки 211–234) исправить описание после изменения профиля R-H61: у пресета architect теперь есть shell (yes), в notable tools добавить shell и PTC; отметить, что PTC включён по умолчанию для всех пресетов (включая standard, ptc и все ролевые), и убрать впечатление, что PTC есть только у ux/presenter/backend; обновить строки таблицы так, чтобы они соответствовали profile/cordis.patch.yml (все пресеты PTC, архитектор с терминалом). Проверить, нет ли в docs/ARCHITECTURE.md или docs/TERMINOLOGY.md ложных утверждений про отсутствие терминала у архитектора или PTC только у части пресетов; поправить только реально ложное. Прогнать node scripts/check-documentation.mjs и node scripts/check-role-table.mjs; вернуть diff, команды/вывод/коды. Не менять профиль, код, state и analysis; живой :3080 не трогать.
