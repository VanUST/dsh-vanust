---
id: TASK-656
kind: task
title: "H11/T4-fix — TESTER: агентский прогноз решения и полное покрытие R-H31"
status: done
revision: 6
createdAt: 2026-12-22T14:01:55.913Z
updatedAt: 2026-12-24T10:31:35.579Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revisions/status, verdicts и что не проверено."
    done: false
boardId: task-mxyrvti2-f7cgbv
nonScope: ["Не менять продукт, profile, state, docs (кроме docs/cases/), analysis и :3080; не выводить секреты", "Не создавать искусственную поломку; red на реальной прошлой версии"]
owner:
  kind: agent
  label: TESTER
  sessionId: ba5c61a4-4da8-44d0-a1e3-ca9fed0cb4c2
preset: tester
reqIds: [R-H31, R-H41]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h18-h11/, docs/cases/]
sessions:
  - sessionId: ba5c61a4-4da8-44d0-a1e3-ca9fed0cb4c2
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-21T15:37:35.430Z
---

Обновить независимые кейсы H11: (1) docs/cases/h18-h11/forecast.mjs — добавить проверку, что агент через публичный upsert может пересмотреть forecast/falsification решения (by:"agent") и история сохраняет before/after и причину, а изменение остальных полей решения агентом требует владельца; (2) docs/cases/h18-h11/limit.mjs — убедиться, что проверяются R-H31 AC-4 (остановка только затронутых, независимая работа, четыре варианта) и AC-5 (отсутствие надёжного прогноза и срок уточнения); расширить coveredCriterionIds кейса R-H31 до AC-1..AC-5 через case_update. После изменения драйверов перепривязать testPath, измерить wrong-product red на прошлой версии (24b1d004 или реальная копия до фикса/до изменений; поведенческий отказ, не импорт), green на текущем дереве; записать verdicts R-H31/R-H41 на новых runId, проверить case_get (status verified, покрытие), case_gate. Link tasks remain task-mxym6gwk-kikvp3 и task-mxyr3267-p3m3kc. Вернуть red/green runId, вывод/коды, revisions/status и что не проверено; временные файлы только /tmp; продукт/profile/state/:3080 не менять.
