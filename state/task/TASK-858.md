---
id: TASK-858
kind: task
title: "Ядро: plan.json — полный машинный вид плана с группами"
status: done
revision: 4
createdAt: 2026-12-06T18:29:54.331Z
updatedAt: 2026-12-06T18:38:52.846Z
boardId: task-mxc6eizn-g2zj9r
nonScope: ["plugins/project-state-panel/ — клиент переключим отдельной задачей", "Формат coverage.json и матрицы не менять", "Живой сервер 3080 и установленный дом не трогать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 73166252-f78f-44da-946b-31688fa867dd
preset: backend
reqIds: [REQ-357]
resultEvidence: ["node --test \"plugins/project-state/test/*.test.mjs\" → ℹ tests 71, pass 71, fail 0, exit 0 (6 новых в plan-json.test.mjs)", "Старый и новый views.mjs на одних данных: plan.md sha256 fba6146b… = fba6146b…, plan.yaml d0cae2bf… = d0cae2bf…, exit 0", "Реальный прогон regenerateViews на копиях: plan.json 42 215 байт, schemaVersion 1, complete true, initiatives 17, requirementsListed 37, duplicates [], verifyOk true", "Красный на копии из HEAD: SyntaxError — renderPlanJson не экспортируется, exit 1", "inDebt null без источника долга (не 0); путь с долгом покрыт фикстурой: debt R-1 → inDebt 1, decision [R-1, R-2]"]
resultSummary: "Ядро состояния выпускает state/views/plan.json рядом с plan.md и plan.yaml из того же planSections: группы «что делать дальше» переехали в ядро одной функцией (первое совпадение, каждая строка один раз), плюс счётчики, отсрочка, открытые задачи, решения, черновики и автоархив отдельно. plan.md и plan.yaml для тех же данных не изменились побайтово. 71/71 тестов, красный на копии из HEAD."
role: BACKEND
scope: [plugins/project-state/]
sessions:
  - sessionId: 73166252-f78f-44da-946b-31688fa867dd
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Реализовать первую часть решения ARCH-PANEL-PLAN-1: ядро состояния отдаёт полный машинный вид плана, чтобы панель перестала считать его сама.

Сейчас: plugins/project-state/lib/views.mjs строит plan.md и plan.yaml из planSections («единственная производная обоих планов»), а группировку «что делать дальше» считает клиент панели (PLAN_GROUPS в plugins/project-state-panel/client.js:3070). Нужно перенести правило групп в ядро и выпустить state/views/plan.json.

Сделай:
1. В views.mjs заведи одну функцию группировки (перенеси смысл PLAN_GROUPS): группы по порядку — «нужно решение» (в долге или violated, не backlog), «отложено» (deferred, не в долге), «подтверждено» (proven), «снято и заменено» (withdrawn/superseded/rejected), «бэклог» (tier backlog), «осталось» (unverified без долга). Каждое требование попадает РОВНО в одну группу — первую подходящую; ничего не теряется и не дублируется, нераспознанный статус идёт отдельной группой.
2. plan.json (schemaVersion 1, generatedAt, complete/inputs как у coverage.json, если это принято в проекциях): инициативы по порядку с id, title, order; у каждой — группы с id, label и требованиями (id, reqId, title, status, tier, debt, criteria count, covered count, working task, evidence state если он уже есть в данных); счётчики (в долге, подтверждено, не подтверждено, нарушено, отложено, бэклог, снято/заменено, ближайшая отсрочка); openTasks по трассировке; decisions; черновики и автоархив — отдельными списками, не в итогах. Панель должна суметь нарисовать экран только из этого файла, без docs/analysis/*.json.
3. regenerateViews пишет plan.json рядом с plan.md и plan.yaml; отсутствие или неполнота данных не превращается в пустой план — поле complete/inputs и причина.
4. plan.md и plan.yaml остаются для человека и ленты: их формат и содержимое для тех же входных данных не меняются.
5. Тест в plugins/project-state/test/ (или tests/): каждое требование ровно в одной группе; строки не дублируются; план на реальных записях парсится; plan.md не изменился по сравнению с текущим выводом на тех же данных.

Не трогай клиент панели — его переключение на plan.json отдельная задача.
