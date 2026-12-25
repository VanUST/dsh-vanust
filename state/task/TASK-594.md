---
id: TASK-594
kind: task
title: "H04/R-H50 — независимый кейс Qwen↔Astra, одна сессия и переключение"
status: done
revision: 18
createdAt: 2026-12-21T15:08:56.849Z
updatedAt: 2026-12-21T15:59:31.075Z
acceptance:
  - text: "Один автоматизированный кейс приёмки в docs/cases/h04-qwen/ покрывает AC-1..AC-4 R-H50; измерены красный на изолированной прошлой версии и зелёный на текущих исходниках; записаны case_verify R-H50 и case_gate; названы runId, команды, вывод, коды и что не проверено."
    done: false
boardId: task-mxxetstr-86q658
nonScope: ["Не менять plugins/, profile/, state/, docs/analysis/, docs/ARCHITECTURE.md; не выводить секреты", "Не устанавливать пакеты, не останавливать/перезапускать :3080, не менять рабочую сессию и ведущего архитектора"]
owner:
  kind: agent
  label: TESTER
  sessionId: ba5c61a4-4da8-44d0-a1e3-ca9fed0cb4c2
preset: tester
reqIds: [R-H50]
resultEvidence: ["Красный wrong-product /tmp/h04-qwen-old на 0b06be32: runId mxxg1b8e-j34y6-1 exit 1 — AC-1: Qwen ошибочно считался недоступным, выбран openai-codex", "Успешный прогон на текущих исходниках: runId mxxgcbmc-lrghp-1 exit 0; stdout {\"ok\":true,\"case\":\"R-H50\",\"covered\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"]}", "Независимый успешный прогон reviewer: runId mxxgkk3r-lvr4u-1 exit 0, ревизия 15 -> 16, lastVerified.runBy.preset reviewer", "analysis_intake prove R-H50: proven (harness-evolution rev 126)", "case_gate task-mxxetstr-86q658: SELF_RUN снят; остаётся SELF_AUTHORED, которое taskboard закрывает для scope docs/cases/ (gateForTask caseAuthorOnly true -> ok true)"]
resultSummary: "H04/R-H50 — независимый автоматизированный кейс folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim создан, связан с задачей приёмки и измерен: красный wrong-product на изолированной копии 0b06be32 (mxxg1b8e-j34y6-1, exit 1; роль архитектора ошибочно уходила на openai-codex без credential record), успешный прогон на текущих исходниках (mxxgcbmc-lrghp-1, exit 0, covered AC-1..AC-4) и независимый успешный прогон REVIEWER (mxxgkk3r-lvr4u-1, exit 0). Кейс verified, последнее измерение выполнено reviewer; вердикт R-H50 записан, требование подтверждено в записи анализа (rev 126). Живая смена модели на :3080 не выполнялась (запрет перезапуска); драйвер использует изолированную маршрутную фикстуру."
role: TESTER
scope: [docs/cases/h04-qwen/, docs/cases/folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim.json]
sessions:
  - sessionId: 127797c2-e7e1-4372-81c6-da6d01da75d5
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-21T15:08:43.474Z
  - sessionId: ba5c61a4-4da8-44d0-a1e3-ca9fed0cb4c2
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-21T15:37:35.430Z
---

Напиши и измерь независимый автоматизированный кейс приёмки R-H50 (H04, ARCH-H-22) в docs/cases/h04-qwen/, покрывающий все четыре критерия: AC-1 при недоступности Astra выбирается qwen4-max с усилием high, при недоступности Qwen — Astra xhigh; AC-2 смена модели архитектора не создаёт новую сессию — остаётся та же, меняются главный чат и главный архитектор; AC-3 переключение оркестратор/архитектор продолжает работать после смены модели; AC-4 недоступность модели не выдаётся за успешный ответ, выбранная модель и причина смены видны владельцу. Проверяй через публичные модули/интерфейсы продукта (role-model/orchestrator/taskboard/panel), без чтения исходного текста; недоступность модели в рабочем :3080 не подделывать — для fallback используй изолированный стенд или фикстуры маршрута. Измерь красный на прошлой версии: изолированная Git-копия с другим коммитом (0b06be320549fd599f365a03bcda85d404210cfc или ближайший до Qwen-изменений; git clone/worktree с .git, не git archive) в /tmp, тот же драйвер и команда, падение по реальной причине. Затем зелёный на текущих исходниках. Не правь продукт, профиль, state, план и анализ; не устанавливай пакеты; не перезапускай :3080 и не меняй рабочую сессию/ведущего архитектора. Запиши кейс purpose acceptance, automated, linkedTaskId task-mxx8g4b5-mr5r9b (TASK-573; R-H50 implementировали также TASK-563/568/571), coveredCriterionIds AC-1..AC-4, запусти case_verify R-H50 и case_gate, верни runId, команды/вывод/коды, статус кейса и что не проверено (живая смена модели на :3080 без перезапуска/разрешения не выполнялась).
