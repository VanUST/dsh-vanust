---
id: TASK-525
kind: task
title: "Виды для иерархии: инициатива в требовании и индекс кейсов"
status: done
revision: 8
createdAt: 2026-11-29T11:37:58.066Z
updatedAt: 2026-11-29T11:45:06.319Z
boardId: task-mx1rm65s-foy3ei
nonScope: ["Не менять панель (client.js) — следующая задача.", "Не менять схему записи анализа и журнал."]
owner:
  kind: agent
  label: BACKEND
  sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
preset: backend
reqId: REQ-312
reqIds: [REQ-312]
resultEvidence: ["state/views/index.json: 271 550 → 290 185 B (+18 635 при лимите 25 КБ); новый state/views/cases.json 37 435 B; требования со связью с инициативой 303 из 303; кейсов в индексе 121.", "Продуктовая генерация через createStateService({cwd}).regenerateViews() exit 0: reqsWithInitiative 303, caseRows 121, marks {missing 54, linked 63, unknown 4}, deterministic true.", "Набор project-state 46/46 exit 0; негативный контроль CASE_NEGATIVE_CONTROL=hierarchy-views exit 1.", "Кейс ierarkhiya-v-vidakh-initsiativa-v-trebovanii-i-indeks-keysov verified: красный mx1rtpu4-kx9bg exit 1, зелёный mx1rtsq1-3sda0 exit 0."]
resultSummary: "Виды для иерархии готовы и доказаны: требование несёт инициативу (303 из 303), появился индекс кейсов с последним прогоном и пометками, индекс вырос на 18,6 КБ при лимите 25."
role: BACKEND
scope: [plugins/project-state/lib/views.mjs, plugins/project-state/test/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Дай панели данные для иерархии «инициатива → требование → кейс» на уровне генератора видов. Сейчас инициатива в строке требования не выводится, хотя модель её вычисляет (из-за этого первый уровень требует 303 чтений файлов state/req/*.md), а индекса кейсов нет вовсе (третий уровень стоит 120 чтений и почти мегабайт). Сделай: (1) в строку REQ в state/views/index.json добавь поля initiative и requirementId (аддитивно); (2) добавь генерируемый вид state/views/cases.json: id, title, status, reqId, linkedTaskId, automated, последний прогон (runId, mode, exitCode, at, passed) и число прогонов; при двух носителях прогонов (встроенный runs[] и каталог runs/) выбери один, назови выбор и причину; (3) приложи размеры до и после и сколько требований получили связь с инициативой; (4) тесты: строка REQ содержит инициативу, индекс кейсов содержит все 120 кейсов, кейс без reqId виден с пометкой; (5) прогони набор project-state, приложи коды. Верни: что изменилось, размеры, коды, что осталось.
