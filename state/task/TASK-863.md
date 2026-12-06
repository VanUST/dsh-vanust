---
id: TASK-863
kind: task
title: "Починить panel-proof-return: инвариант через plan.json"
status: done
revision: 4
createdAt: 2026-12-06T18:51:01.263Z
updatedAt: 2026-12-06T18:55:53.135Z
boardId: task-mxc75tpd-g30akk
nonScope: ["plugins/project-state-panel/ — не менять", "Другие тесты не переписывать", "Живой сервер 3080 не трогать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a6e70f71-2859-4acf-98c4-310d3b499ee7
preset: backend
reqIds: [REQ-357]
resultEvidence: ["Красный до правки: node --test plugins/project-state/test/panel-proof-return.test.mjs → AssertionError «the panel exports no analysisRequirementRows/planGroupsOf/PlanMode under __test», exit 1", "Зелёный после: тот же файл → 1/1 pass, exit 0; тест строит plan.json через renderPlanJson и рисует PlanMode с rows: []", "Негативный контроль: копия панели с испорченным planProofLabel → 2 нарушения, exit 1", "Весь набор: node --test \"plugins/project-state/test/*.test.mjs\" → 76/76, exit 0", "Дубля нет: plan-json.test.mjs проверяет ядро, plan-screen.test.mjs — экран на рукописной фикстуре; этот — границу «ядро записало plan.json → экран нарисовал»"]
resultSummary: "panel-proof-return больше не зовёт удалённый шов: тест строит state/views/plan.json через renderPlanJson и проверяет инвариант на экране — упавший кейс не делает требование доказанным, строка печатает «Доказательство потеряно»/«Доказательства нет» из проекции. Набор ядра 76/76, красный до правки и негативный контроль на испорченном planProofLabel."
role: BACKEND
scope: [plugins/project-state/test/]
sessions:
  - sessionId: a6e70f71-2859-4acf-98c4-310d3b499ee7
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Починить красный тест plugins/project-state/test/panel-proof-return.test.mjs: он зовёт удалённый тестовый шов панели (api.planGroupsOf, PlanMode({rows, debt, data})), поэтому падает после переключения экрана «План» на plan.json.

Сделай:
1. Перепиши тест на фикстуру plan.json (образец — plugins/project-state-panel/test/plan-screen.test.mjs): проверяемое поведение сохрани — падение кейса не делает требование доказанным, а строка плана показывает доказательство потерянным/отсутствующим по данным проекции, не по факту существования кейса.
2. Если та же проверка уже покрыта plugins/project-state/test/plan-json.test.mjs и переписывание дало бы дубль — оставь одну проверку, назови, какая осталась и почему вторая удалена. Ослаблять проверки нельзя.
3. Прогони node --test plugins/project-state/test/panel-proof-return.test.mjs и node --test \"plugins/project-state/test/*.test.mjs\"; приведи вывод и коды возврата. Назови, если в наборе остались другие красные и почему они не твои.
