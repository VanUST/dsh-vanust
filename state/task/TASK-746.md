---
id: TASK-746
kind: task
title: "Набор ролей: тест догоняет close у BACKEND"
status: done
revision: 5
createdAt: 2026-12-04T18:29:23.317Z
updatedAt: 2026-12-04T18:31:36.749Z
acceptance:
  - text: "Набор BACKEND в тесте совпадает с фактическим составом роли; другие пресеты сверены."
    done: false
  - text: "Полный `make test` зелёный (142/142) или назван следующий шаг, где он останавливается."
    done: false
  - text: "Изменение названо: почему роль получила close и почему тест это закрепляет."
    done: false
boardId: task-mx9bigxd-y23eoa
chore: true
choreReason: "Обновление ожидания теста под фактический набор ролей: роль BACKEND получила close, без него она не может закрыть собственную строку; тест отстал и останавливает финальный прогон."
nonScope: ["Не менять состав ролей", "Не перезапускать сервер", "Не трогать другие тесты без названной причины"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["tests/e1/role-tools.test.mjs — 4/4 exit 0: ожидание BACKEND [read, write, run, close] с комментарием, что владелец области закрывает собственную строку", "Сверка других пресетов тем же тестом: research (read+web с ключом), orchestrator (board-инструменты с ключом taskboard), tester (case_run с ключом test-cases) — расхождений нет", "make verify 22/22 exit 0; полный make test доходит до шага 124/142 и упирается в tests/w2/class-close.test.mjs — другая проверка"]
resultSummary: "Тест набора ролей догнал фактический состав: у BACKEND [read, write, run, close], close обоснован — владелец области закрывает собственную строку, без него строки закрывались чужими руками. Тест 4/4, другие пресеты сверены, make verify 22/22."
role: BACKEND
scope: [tests/e1/role-tools.test.mjs]
---

Привести проверку набора ролей в соответствие с фактическим составом и вернуть `make test` в зелёное.

1. Подтверди расхождение: `tests/e1/role-tools.test.mjs` против `plugins/orchestrator/role-tools.mjs`.
2. Обнови ожидание BACKEND с учётом `close`, с комментарием, что роль закрывает собственную строку; сверь остальные пресеты на такие же расхождения.
3. Прогони `make test` целиком; если он остановится дальше — назови следующий шаг и причину.
4. `make verify` — код.

Верни: что было и стало, почему `close` у роли оправдан, коды `make test` и `make verify`, что не проверено.
