---
id: TASK-619
kind: task
title: "ARCH: восстановление строки доски (явный маршрут deepseek)"
status: done
revision: 4
createdAt: 2026-12-02T10:26:23.246Z
updatedAt: 2026-12-02T10:34:44.336Z
boardId: task-mx5zdo3k-33v350
owner:
  kind: agent
  label: SYSTEM-ARCHITECT
  sessionId: d3507b10-8911-4709-8360-46c94ffb8292
preset: architect
reqIds: [REQ-326, REQ-327, REQ-328]
resultEvidence: ["analysis_read taskboard-restore-from-ledger rev 12: decisions[1] = ARCH-RESTORE-1, openQuestions[Q1].answer заполнен", "docs/ARCHITECTURE.md: §2 CT-RESTORE, §4 два инварианта, §6 страница board-restore; дата 2026-12-02", "designmap/pages/board-restore.excalidraw: 6 узлов, 5 связей, map_lint 100/100 (рендер недоступен: playwright-core не установлен)"]
resultSummary: "Решение ARCH-RESTORE-1 записано в decisions[] (rev 12), Q1 отвечен: восстановление в загрузочном проходе доски, revision=1, только отсутствующие открытые строки, журнал не пишется, /taskboard ждёт восстановления, task_remove сначала закрывает TASK, корень действует scope workspace. ARCHITECTURE.md §2/§4/§6 и карта board-restore обновлены (lint 100/100)."
role: SYSTEM-ARCHITECT
scope: [docs/ARCHITECTURE.md, "read-only: plugins/taskboard/, plugins/project-state/, docs/analysis/taskboard-restore-from-ledger.json"]
sessions:
  - sessionId: d3507b10-8911-4709-8360-46c94ffb8292
    label: SYSTEM-ARCHITECT
    role: SYSTEM-ARCHITECT
    status: sleeping
---

Спроектировать восстановление отсутствующей открытой строки доски из журнала проекта и вернуть решение, готовое к записи как ARCH- в decisions[] записи анализа taskboard-restore-from-ledger. Владелец выбрал вариант A; вариант B отвергнут. Нужны: где в коде точка восстановления, какой revision получает строка и как это живёт с compare-and-set панели, какие инварианты удерживаются, как не воскресить закрытую и не перезаписать живую строку, чем проверяется и как откатывается.
