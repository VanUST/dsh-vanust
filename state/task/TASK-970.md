---
id: TASK-970
kind: task
title: "Свести строку счётчиков плана с плитками"
status: done
revision: 7
createdAt: 2026-12-08T14:06:47.371Z
updatedAt: 2026-12-08T14:16:51.425Z
acceptance:
  - text: "Строка счётчиков на экране Plan строится из тех же групп, что и плитки: числа суммируются в Requirements и совпадают с плитками (на текущих данных — 43 = 3+4+36+0+0+0)."
    done: false
  - text: "Ни одно число не подписано «proven», если оно не равно числу подтверждённых требований; отдельного перекрывающегося счётчика «in debt» в строке нет."
    done: false
  - text: "Панельные тесты зелёные; изменение только в строке счётчиков и её подписях."
    done: false
boardId: task-mxervda2-vm9fsd
chore: true
choreReason: "Дефект экрана Plan: строка счётчиков и плитки считают разными правилами и не сходятся; новый требования не реализует."
nonScope: ["Не менять plan.json, views.mjs, группы и порядок; не перезапускать :3080; не трогать state/ и записи анализа."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["Браузерный прогон: \"Requirements: 43 · 3 Needs a decision · 4 Deferred · 36 Proven · 0 Removed or replaced · 0 Backlog · 0 Remaining\"; плитки те же; sum=43; exit 0", "node --test plugins/project-state-panel/test/*.test.mjs → 67/67", "client.js:3624-3629 — строка из groupTotals; plan-screen.test.mjs — assertion обновлён"]
resultSummary: "Строка счётчиков плана сведена с плитками: строится из тех же групп plan.json, сумма частей равна Requirements (43 = 3+4+36+0+0+0), Proven — это плитка Proven (36), перекрывающего in debt больше нет. Тесты 67/67; браузерный прогон на реальном client.js и plan.json exit 0."
role: BACKEND
scope: [plugins/project-state-panel/client.js]
---

Исправить счётчики экрана Plan: строка под заголовком Work plan строится из тех же групп plan.json, что и плитки, и суммируется в Requirements; число подтверждённых подписано proven и совпадает с плиткой Proven; перекрывающегося счётчика in debt в строке нет (он — часть группы «needs a decision»). Правка только в строке счётчиков и её подписях в plugins/project-state-panel/client.js; ядро и plan.json не менять. Прогнать панельные тесты.
