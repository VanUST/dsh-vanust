---
id: TASK-802
kind: task
title: "Замер брифа A: --json у линта поверхностей"
status: done
revision: 5
createdAt: 2026-12-05T20:11:52.660Z
updatedAt: 2026-12-05T20:24:59.010Z
boardId: task-mxaul0sg-0gldis
chore: true
choreReason: "Пункт 4 ревью: первый из двух одинаковых прогонов одной задачи (обычный бриф) для замера стоимости изменения."
nonScope: ["Исходное дерево C:\\dsh-kit — только чтение", "Сервер :3080, профиль, state/ живого проекта", "Другие копии"]
owner:
  kind: agent
  label: BACKEND
  sessionId: ec9eef04-6d98-40aa-821e-dc67021290de
preset: backend
resultEvidence: ["base-a: +8/−0 в scripts/lint-case-surfaces.mjs, тест +55; поведение идентично исходному", "Числа из журнала: 10 шагов, 9 вызовов, 1 208 144 prompt, 6 780 completion, 89.1 с; кеш 1 203 968", "Красный теста против исходного скрипта exit 1; правка возвращена"]
resultSummary: "Прогон A (обычный бриф) принят: 8 добавленных строк, тест 2/2, красный измерен; 10 шагов и 89.1 с, поведение продукта идентично исходному."
role: BACKEND
sessions:
  - sessionId: ec9eef04-6d98-40aa-821e-dc67021290de
    label: BACKEND
    role: BACKEND
    status: sleeping
---

В копии C:\\dsh-kit\\.tmp\\exp\\base-a добавить флаг --json в scripts/lint-case-surfaces.mjs: с флагом печатать один JSON-объект {cases, findings} и выходить 0; без флага оставить прежнюю строку и exit 0. Добавить tests/w3/lint-json.test.mjs, который проверяет оба режима.
