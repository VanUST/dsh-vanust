---
id: TASK-822
kind: task
title: "Тест панели: вернуть тестовый шов или привести ожидание к новому устройству"
status: done
revision: 6
createdAt: 2026-12-06T11:00:32.327Z
updatedAt: 2026-12-06T11:12:09.784Z
acceptance:
  - text: "plugins/project-state/test/panel-proof-return.test.mjs зелёный на текущем дереве"
    done: false
  - text: "Проверка не отключена и не ослаблена: либо экспорты __test buildHierarchy/parsePlanView восстановлены в client.js, либо тест приведён к новому устройству панели с объяснением, какая сторона была неверна"
    done: false
  - text: "Прогон приведён командой и кодом возврата; изменены только эти два файла"
    done: false
boardId: task-mxbqc5wt-h15yrd
chore: true
choreReason: "Тест панели покраснел после изменения client.js: он ждёт тестовые экспорты, которых нет. Это ремонт проверки, не новая возможность."
nonScope: ["Поведение панели и замер первой отрисовки", "docs/cases/, tests/", "plugins/analysis/, plugins/taskboard/", "Развёртывание"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-351]
resultEvidence: ["До: node --test plugins/project-state/test/panel-proof-return.test.mjs → AssertionError: the panel exports no buildHierarchy/parsePlanView under __test, exit 1", "После: tests 1, pass 1, fail 0, exit 0; node --test plugins/project-state/test/*.test.mjs → 65/65, exit 0", "Контрольный отказ: CASE_NEGATIVE_CONTROL=expect-pre-fix → тест падает на своём утверждении, exit 1", "git show d83fa9b и поиск в HEAD подтверждают: buildHierarchy/parsePlanView удалены до правки панели, клиент их не терял"]
resultSummary: "Неверной стороной оказался тест: он звал удалённый в d83fa9b тестовый шов панели. Тест переписан на существующее устройство (analysisRequirementRows/planGroupsOf/PlanMode) и проверяет то же требование: упавший кейс не попадает в Proven, карточка рисует полный заголовок. Поведение панели не менялось; 65/65 зелёные, контрольный отказ работает."
role: BACKEND
scope: [plugins/project-state/test/panel-proof-return.test.mjs, plugins/project-state-panel/client.js]
---

Вернуть зелёный plugins/project-state/test/panel-proof-return.test.mjs, который ждёт от plugins/project-state-panel/client.js экспорты __test buildHierarchy/parsePlanView. Определить, что неверно: клиент потерял тестовый шов при правке первой отрисовки или тест устарел под новое устройство панели. Исправить причину на той стороне, которая неверна, не отключая проверку.
