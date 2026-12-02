---
id: TASK-616
kind: task
title: "ARCH: восстановление строки доски из журнала (вариант A)"
status: cancelled
revision: 4
createdAt: 2026-12-02T10:22:27.419Z
updatedAt: 2026-12-02T10:24:11.501Z
boardId: task-mx5z8m8u-l0kd0u
nonScope: ["не править продуктовый код — решение и, если нужно, запись в docs/ARCHITECTURE.md", "не менять ROOT_POLICY/персоны/профиль", "не трогать развёртывание и не перезапускать сервер", "не менять схему state/ и формат журнала"]
owner:
  kind: agent
  label: SYSTEM-DESIGNER
  sessionId: a3b2ed02-a5df-4e5f-92b2-db53278ae7a3
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
role: SYSTEM-DESIGNER
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
sessions:
  - sessionId: a3b2ed02-a5df-4e5f-92b2-db53278ae7a3
    label: SYSTEM-DESIGNER
    role: SYSTEM-DESIGNER
    status: sleeping
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A; вариант B отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, как не воскресить закрытую и не перезаписать живую строку, чем проверяется и как откатывается.
