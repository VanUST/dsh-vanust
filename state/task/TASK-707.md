---
id: TASK-707
kind: task
title: "Кейсы на критерии C02, C03 и C04 матрицы покрытия"
status: cancelled
revision: 5
createdAt: 2026-12-04T16:23:22.094Z
updatedAt: 2026-12-04T16:43:11.661Z
boardId: task-mx970ffs-8vwpsm
nonScope: ["Не менять драйвер и продуктовый код", "Не устанавливать архивы, не перезапускать сервер", "Не менять запись анализа и доску", "Не перемерять TEST-065"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-336]
role: TESTER
scope: [docs/cases/]
---

Записать три кейса приёмки — по одному на критерий REQ-015-C02, C03, C04 — и измерить каждый, чтобы гейт закрытия TASK-098 видел покрытие всех четырёх критериев.

Причина: гейт доски (`plugins/test-cases/test-cases.mjs:598–601`) засчитывает критерий только кейсу, чей `criterionId` его называет; TEST-065 называет `REQ-015-C01`. Запись анализа берёт покрытие из `coveredCriterionIds`, но доска — нет. Поэтому нужен кейс на каждый критерий, все на том же закреплённом драйвере.

Для каждого из C02, C03, C04:
1. `case_record`: свой заголовок и текст требования по этому критерию; `kind: scenario`, `automated: true`, `testPath: docs/cases/drivers/t-live-b11.mjs`, `runCommand: node docs/cases/drivers/t-live-b11.mjs`, `criteriaId`/`criterionId` — этот критерий, `coveredCriterionIds: [REQ-015-C01…C04]`, `reqId: REQ-015`, `linkedTaskId: task-mx8umwpl-gcqwpz`, `surfaceFiles` те же два `package.json`, что у TEST-065, `negativeControl: "b11-matrix-missing"`, `failsWhen`/`trigger`/`oracle`/`realism` — под этот критерий (oracle: `state/req/REQ-015.md`), `realismReviewedBy: "orchestrator"`, `realismReviewedAt: "2026-12-04T10:47:35.253Z"`.
2. `case_run` red: `cwd: /tmp/b11-wrong-product`, `taskId: task-mx8umwpl-gcqwpz`, `redSource: "wrong-product"`, без контроля. Ожидается exit 1 по отсутствию матрицы.
3. `case_run` green: рабочее дерево, `taskId: task-mx8umwpl-gcqwpz`, expectedRevision из `case_get`. Ожидается exit 0, 38 проверок.
4. Проверить, что кейс `verified` и его `lastVerified.runId` — зелёный прогон.

В конце — `case_gate` по `task-mx8umwpl-gcqwpz`: в покрытии должны быть все четыре критерия, blockers пусты.

Верни в задачу: id трёх кейсов, revision и status каждого, id красного и зелёного прогонов, вывод `case_gate`. Если гейт всё ещё называет критерий непокрытым — назови код и какой именно критерий.
