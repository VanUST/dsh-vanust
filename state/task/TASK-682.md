---
id: TASK-682
kind: task
title: "Батч A1b — TESTER: приёмный кейс сохранённых замеров H01 для R-H01/R-H21"
status: review
revision: 9
createdAt: 2026-12-22T17:00:46.863Z
updatedAt: 2026-12-22T17:06:23.882Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикты R-H01/R-H21, coveredCriterionIds и что не проверено."
    done: false
boardId: task-mxyy9t5o-qqalm0
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не подгонять кейс и не подменять сохранённые числа"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H01, R-H21]
role: TESTER
scope: [docs/cases/h01-baseline/, docs/cases/]
---

По решению архитектора TASK-678 (п.3): создать независимый приёмный кейс (purpose acceptance) для сохранённой записи H01, без требования неизменности текущего :3080. Кейс проверяет docs/cases/h01-baseline/baseline-2026-12-16.json и repeat-2026-12-16.json: метод, объём/версия/среда, этапы и полное время без двойного счёта параллельной работы, пропущенный замер записан null с причиной (не 0), повторная сверка ≥25 метрик, отдельная формула потенциальной экономии (не выданная за измерение), baseline и repeat сняты на одном развёртывании по самой записи. Ожидаемый результат: exit 0, failures пусто, metrics launches_measured 2, chats_measured 2, repeat_compared >=25, parallel_not_summed 1, savings_formula_separate 1, missing_recorded_as_null 0; coveredCriterionIds R-H01 AC-1/AC-2 и R-H21 AC-1/AC-2/AC-3. Драйвер — новый docs/cases/h01-baseline/acceptance.mjs (или отдельный файл, не ломая существующий check.mjs); linkedTaskId кейса = task-mxq74937-725mb1 (есть в trace обоих требований); reqId R-H01 (R-H21 назван в тексте кейса). Измерить wrong-product red на git-копии без сохранённой записи H01 (или до её появления) — поведенческий отказ, не импорт; green на текущем дереве; записать вердикты R-H01 и R-H21 с taskId task-mxq74937-725mb1. Не менять продукт, profile, state, analysis и :3080; править только docs/cases/. Вернуть red/green runId, вывод/коды, revision/status, вердикты и что не проверено.
