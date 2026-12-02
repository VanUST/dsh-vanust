---
id: TASK-605
kind: task
title: "ARCH: восстановление строки доски из журнала (вариант A), маршрут kimi"
status: cancelled
revision: 4
createdAt: 2026-12-01T19:52:06.578Z
updatedAt: 2026-12-01T19:52:22.452Z
boardId: task-mx545cjq-h147eg
nonScope: ["не править продуктовый код — решение и запись в docs/ARCHITECTURE.md", "не менять ROOT_POLICY/персоны/профиль (это другой наряд)", "не трогать работающее развёртывание и не перезапускать сервер", "не менять схему state/ и формат журнала"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: a36fa7c8-2fdd-44d4-9775-d770291af5b8
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
role: ARCHITECT
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
sessions:
  - sessionId: a36fa7c8-2fdd-44d4-9775-d770291af5b8
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A («доска восстанавливает строку из журнала»); вариант B (панель пишет статус через ядро) отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, чем проверяется и как откатывается.
