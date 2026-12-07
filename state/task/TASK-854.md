---
id: TASK-854
kind: task
title: "Тест: одна группа на требование и честная подпись прогона"
status: done
revision: 6
createdAt: 2026-12-06T18:24:07.629Z
updatedAt: 2026-12-06T19:33:27.081Z
acceptance:
  - text: "Новый тест plan-groups.test.mjs существует и проверяет обе правки."
    done: false
  - text: "node --test \"plugins/project-state-panel/test/*.test.mjs\" на текущем дереве — зелёный, вывод и код возврата приведены."
    done: false
  - text: "Тот же тест на копии client.js из HEAD — красный, причина названа (функций нет или группа дублируется)."
    done: false
  - text: "Кроме нового теста и, если нужно, экспорта для теста, продуктовый код не менялся."
    done: false
boardId: task-mxc67a17-6a9s25
nonScope: ["Другие изменения интерфейса и стилей не вносить", "Сервер 3080, живой дом и профиль не трогать", "Другие тесты и кейсы не менять"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-357]
resultEvidence: ["node --test plugins/project-state-panel/test/*.test.mjs — 46/46, exit 0", "plan-screen тест: одна группа на требование, подпись прогона следует за run"]
resultSummary: "План больше не повторяет требование в двух группах, подпись прогона честная; тесты успешны."
role: BACKEND
scope: [plugins/project-state-panel/]
---

Новый вопрос, не повторяй прошлые отчёты. Нужно закрепить тестами две небольшие правки в plugins/project-state-panel/client.js и прогнать набор.

Правка 1 — planGroupsOf (около строки 3088): каждая строка попадает РОВНО в одну группу, первую подходящую по порядку PLAN_GROUPS; раньше каждая группа фильтровала весь список, и требование (unverified + в долге) оказывалось и в «Нужно решение», и в «Осталось».
Правка 2 — requirementProofState (около строки 2034): у неподтверждённого требования подпись прогона — «Последний прогон принят» (exitCode 0) или «Последний прогон — отказ»; «Принятый прогон» остаётся только при status 'proven'.

Сделай:
1. Новый тест plugins/project-state-panel/test/plan-groups.test.mjs в стиле существующих тестов панели (загрузка client.js с подставным React, как в counts-and-sort.test.mjs):
   - planGroupsOf получает список из двух строк: одна одновременно подходит под 'decision' (debt true, status unverified) и 'remaining' (status unverified), другая — только под 'remaining'; проверь, что первая лежит ровно в 'decision' и не лежит в 'remaining', вторая — ровно в 'remaining'; сумма строк по группам равна числу строк, дублей нет;
   - requirementProofState: status 'unverified' + evidence exitCode 0 → текст начинается с «Последний прогон принят»; status 'proven' + exitCode 0 → «Принятый прогон»; exitCode 1 → «Последний прогон — отказ» (или для proven — «Измеренный отказ», как в коде).
   Если эти функции не экспортируются из client.js, добавь экспорт для теста тем же способом, каким файл уже экспортирует внутренние помощники (не меняй поведение).
2. Прогони node --test "plugins/project-state-panel/test/*.test.mjs" два раза: на текущем client.js (зелёный) и на копии client.js из git HEAD в отдельном каталоге через PANEL_ROOT, как это делает test-all (красный: новых функций нет или группы дублируются). Приведи вывод и коды возврата обоих прогонов.
