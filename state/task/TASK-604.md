---
id: TASK-604
kind: task
title: "ARCH: восстановление строки доски из журнала (вариант A)"
status: cancelled
revision: 9
createdAt: 2026-12-01T19:51:08.369Z
updatedAt: 2026-12-01T19:52:38.619Z
boardId: task-mx5443j2-qm1ajr
nonScope: ["не править продуктовый код — решение и запись в docs/ARCHITECTURE.md", "не менять ROOT_POLICY/персоны/профиль (это другой наряд)", "не трогать работающее развёртывание и не перезапускать сервер", "не менять схему state/ и формат журнала"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
role: ARCHITECT
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A («доска восстанавливает строку из журнала»); вариант B (панель пишет статус через ядро) отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, чем проверяется и как откатывается.
