---
id: TASK-617
kind: task
title: "ARCH: восстановление строки доски из журнала (свежая сессия DESIGN-LEAD)"
status: cancelled
revision: 4
createdAt: 2026-12-02T10:22:37.059Z
updatedAt: 2026-12-02T10:24:11.767Z
boardId: task-mx5z8ttm-j5uxd7
owner:
  kind: agent
  label: DESIGN-LEAD
  sessionId: 4e2264f1-17e8-4c92-a134-caee626eca7c
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
role: DESIGN-LEAD
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
sessions:
  - sessionId: 4e2264f1-17e8-4c92-a134-caee626eca7c
    label: DESIGN-LEAD
    role: DESIGN-LEAD
    status: sleeping
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A; вариант B отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, как не воскресить закрытую и не перезаписать живую строку, чем проверяется и как откатывается.
