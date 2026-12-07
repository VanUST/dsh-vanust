---
id: TASK-712
kind: task
title: "Перепривязать кейс B-1 к приёмке и перемерить"
status: done
revision: 5
createdAt: 2026-12-04T16:51:13.314Z
updatedAt: 2026-12-04T17:28:01.444Z
boardId: task-mx98074y-7ofzla
nonScope: ["Не менять драйвер, тесты, продуктовый код", "Не устанавливать и не перезапускать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-337]
resultEvidence: ["Кейс b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre rev 6: linkedTaskId task-mx97px9d-fhmhu8, verified, redFirst mx980hh8-i5joc-1 (exit 1), lastVerified mx980kk2-7ej18-1 (exit 0)", "Красный mx980hh8-i5joc-1 в /tmp/board-gates-old (HEAD ea1c4925, продукт d83fa9be): три набора тестов гейтов падают; зелёный mx980kk2-7ej18-1 в рабочем дереве: 4/4, CASE_SUMMARY coveredCriterionIds REQ-016-C01…C05", "docs/analysis/init-board.json rev 8 — требование B-1 proven, evidence runId mx980kk2-7ej18-1, build tree 1bc01b89…"]
resultSummary: "Кейс B-1 перепривязан к приёмке TASK-110 и перемерен на тех же байтах драйвера: красный на копии дерева без правки, зелёный на рабочем дереве; закрытие TASK-110 приняло прогон, требование B-1 стало proven (запись init-board rev 8, 1 proven)."
role: TESTER
scope: [docs/cases/]
---

Перепривязать кейс B-1 к задаче task-mx97px9d-fhmhu8 и перемерить его, чтобы закрытие этой задачи засчитало прогон и требование B-1 стало proven.

Почему: кейс записан с linkedTaskId = task-mx97dojm-iackwc (реализующая задача, уже закрыта без прогона). Закрытие task-mx97px9d-fhmhu8 отказано: запись анализа не засчитывает прогон кейса, привязанного к другой задаче.

Шаги:
1. `case_get` — revision.
2. `case_update` с `expectedRevision`: `linkedTaskId: "task-mx97px9d-fhmhu8"`. Проверка кейса при этом снимется — это ожидаемо.
3. `case_run` red: cwd `/tmp/board-gates-old` (или свежая копия), `taskId: task-mx97px9d-fhmhu8`, `redSource: "wrong-product"`, без контроля. Ожидается exit 1, три набора тестов падают.
4. `case_run` green: рабочее дерево, `taskId: task-mx97px9d-fhmhu8`, expectedRevision из `case_get`. Ожидается exit 0, 4/4.
5. `case_get` и `case_gate` по `task-mx97px9d-fhmhu8` — кейс verified, blockers пусты.

Верни: новые id прогонов, status кейса, вывод гейта. Ничего не закрывай.
