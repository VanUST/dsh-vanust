---
id: TASK-780
kind: task
title: "Проверка пакетного закрытия: прогон на каждую задачу"
status: done
revision: 4
createdAt: 2026-12-05T18:38:42.560Z
updatedAt: 2026-12-05T18:47:11.800Z
boardId: task-mxara5g4-s4suy3
chore: true
choreReason: "Ревью (пункт 1) фиксирует непокрытый путь: пакетное закрытие с прогоном на каждую задачу измерено не было, а общая форма — была. Нужна проверка, которая падает, если прогон задачи A утечёт в задачу B."
nonScope: ["plugins/taskboard/taskboard.mjs и любой продуктовый код — поведение уже есть, задача только закрепить его проверкой", "docs/cases/ — кейс приёмки пишет TESTER отдельно", "state/ и .dsh/"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a02e90c5-c367-49d6-9416-9f9f41e59e02
preset: backend
reqIds: [REQ-016]
resultEvidence: ["node --test tests/b1/ac5-batch-runs.test.mjs → tests 1, pass 1, fail 0, exit 0", "node --test (ac1..ac5 + acceptance-batch) → tests 11, pass 11, fail 0, exit 0", "Негативный контроль в копии дерева: игнорировать results[] → AssertionError FR1 planned vs proven, exit 1", "Негативный контроль: общий список runs на все задачи → AssertionError task-a must keep its own run reference, exit 1", "tests/b1/ac5-batch-runs.test.mjs (новый), tests/b1/acceptance-batch.test.mjs:27 (добавлен в FILES)"]
resultSummary: "Пакетное закрытие закреплено проверкой: один вызов с ids+results[] закрывает две задачи, каждая получает только свой прогон (task-a → case-a/run-a, task-b → case-b/run-b), доказательство в записи анализа и result.runs на доске принадлежат своей задаче. Красный на неверном продукте снят в копии дерева двумя правками (игнорировать results[]; общий список на все задачи), каждая exit 1."
role: BACKEND
scope: [tests/b1/ac5-batch-runs.test.mjs, tests/b1/acceptance-batch.test.mjs]
sessions:
  - sessionId: a02e90c5-c367-49d6-9416-9f9f41e59e02
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Закрыть непокрытый путь из ревью: доказать исполняемой проверкой, что пакетное закрытие (`task_close` с `ids` + `results[]`) передаёт каждой задаче её собственный прогон кейса, а не общий список, и что запись анализа получает отдельное доказательство на каждую строку трассировки.
