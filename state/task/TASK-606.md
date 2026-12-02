---
id: TASK-606
kind: task
title: "ARCH: восстановление строки доски из журнала (алиас SYSTEM-DESIGNER)"
status: cancelled
revision: 5
createdAt: 2026-12-01T19:52:27.665Z
updatedAt: 2026-12-02T10:22:27.995Z
boardId: task-mx545sq1-s29klw
nonScope: ["не править продуктовый код — решение и запись в docs/ARCHITECTURE.md", "не менять ROOT_POLICY/персоны/профиль (это другой наряд)", "не трогать работающее развёртывание и не перезапускать сервер", "не менять схему state/ и формат журнала"]
owner:
  kind: agent
  label: SYSTEM-DESIGNER
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
role: SYSTEM-DESIGNER
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A («доска восстанавливает строку из журнала»); вариант B (панель пишет статус через ядро) отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, чем проверяется и как откатывается.
