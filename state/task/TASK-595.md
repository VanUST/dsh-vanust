---
id: TASK-595
kind: task
title: "H13 — независимый прогон сводного кейса приёмки (reviewer)"
status: done
revision: 7
createdAt: 2026-12-21T15:25:10.817Z
updatedAt: 2026-12-21T15:38:32.063Z
acceptance:
  - text: "Названы runId, команда, exit code и вывод case_run; кейс и продукт не изменены."
    done: false
boardId: task-mxxff14f-flqf1l
chore: true
choreReason: "Независимый успешный прогон сводного кейса H13 пресетом reviewer для закрытия приёмки H13."
nonScope: ["Не менять продуктовый код, профиль, state, план и анализ; не перезапускать :3080; не выводить секреты", "Не редактировать кейс и его JSON; только сохранить измеренный прогон"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
resultEvidence: ["case_run green runId mxxfftth-oaija-1, exit 0, stdout docs/cases/runs/h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet/mxxfftth-oaija-1/stdout.log: {\"ok\":true,\"case\":\"H13-acceptance-suite\",\"drivers\":5,\"criteria\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"]}", "case_get ревизия 9 -> 10, статус verified, needsRed false, flaky false, coveredCriterionIds AC-1..AC-4", "git status --short: изменений под plugins/ и в продуктовом коде нет"]
resultSummary: "REVIEWER выполнил независимый успешный прогон сводного кейса H13: case_run green по h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet, ревизия 9 -> 10, runId mxxfftth-oaija-1, exit 0, stdout {\"ok\":true,\"case\":\"H13-acceptance-suite\",\"drivers\":5,\"criteria\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"]}; все пять дочерних драйверов завершились с кодом 0, метрики passed=1, drivers_passed=5, кейс verified. Продукт, профиль, state и :3080 не менялись."
role: REVIEWER
scope: [docs/cases/h13-reliability/, docs/cases/h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet.json]
---

Выполнить один вызов case_run по кейсу h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet в режиме green (сначала прочитать case_get для актуальной ревизии) и вернуть runId, exit code и вывод. Драйвер docs/cases/h13-reliability/acceptance-suite.mjs запускает пять дочерних драйверов H13; на текущих исходниках все проходят. Продукт, кейс, профиль, state и :3080 не менять; только запустить сохранённую команду через case_run и вернуть результат.
