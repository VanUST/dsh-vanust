---
id: TASK-592
kind: task
title: "H13 — независимые кейсы R-H52–R-H55"
status: done
revision: 25
createdAt: 2026-12-21T14:56:46.744Z
updatedAt: 2026-12-21T15:37:11.901Z
acceptance:
  - text: "Четыре автоматизированных кейса приёмки с драйверами в docs/cases/h13-reliability/, каждый покрывает все критерии своего требования; измерены красный на изолированной прошлой версии и зелёный на текущих исходниках; записаны case_verify и case_gate; названы runId, команды, вывод, коды и что не проверено."
    done: false
boardId: task-mxxee56b-61lrba
nonScope: ["Не менять plugins/, profile/, state/, docs/analysis/, docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md; не выводить секреты", "Не устанавливать пакеты и не останавливать/перезапускать :3080; временные копии только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H52, R-H53, R-H54, R-H55]
resultEvidence: ["Красный wrong-product на worktree 0b06be32: R-H52 mxxeugzt-3o2ml-1, R-H53 mxxeukkx-t0hun-1, R-H53 live mxxf2qby-ffljp-1, R-H54 mxxeunvc-tws41-1, R-H55 mxxeurjq-g7lut-1, сводный mxxfahuw-uedjq-1 — exit 1", "Успешный на текущих исходниках: R-H52 mxxeuy03-tui77-1, R-H53 mxxeuzmg-ytsyv-1, R-H53 live mxxf2tp0-wxduk-1, R-H54 mxxev19g-die5t-1, R-H55 mxxev6l6-krymf-1 — exit 0", "Сводный кейс h13-svodnyy-progon-nezavisimykh-keysov-r-h52-r-h55-pokryvaet: REVIEWER runId mxxfftth-oaija-1 exit 0, stdout {\"ok\":true,\"case\":\"H13-acceptance-suite\",\"drivers\":5,\"criteria\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"]}", "analysis_intake prove: proven R-H52, R-H53, R-H54, R-H55 (harness-evolution rev 124)", "case_gate по task-mxxahhs9-vciz2z, task-mxxarswq-wxtrw8, task-mxxaujpp-1c2rtp, task-mxxb1rh0-1s3rwm, task-mxxb3ix3-6gp6hs — ok true, blockers []"]
resultSummary: "H13 — независимые кейсы R-H52–R-H55 созданы, измерены и подтверждены: пять кейсов требований (R-H52, два R-H53 включая живой task_wait, R-H54, R-H55) и сводный кейс; красный на изолированной копии 0b06be32 (wrong-product, exit 1) и успешный на текущих исходниках f447a0fd (exit 0). Сводный кейс независимо прогнан REVIEWER: runId mxxfftth-oaija-1, exit 0, все пять драйверов прошли, coveredCriterionIds AC-1..AC-4. Вердикты требований записаны в JSON кейсов, включая сводный; R-H52–R-H55 подтверждены в записи анализа (rev 124). Живая установленная сборка :3080 не измерялась, так как установка и перезапуск запрещены."
role: TESTER
scope: [docs/cases/h13-reliability/]
sessions:
  - sessionId: a135d99c-68dd-40e0-a1a9-aa5c8a3e4e0b
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-21T14:56:33.440Z
---

Написать и измерить независимые автоматизированные кейсы приёмки для R-H52, R-H53, R-H54, R-H55 (H13, ARCH-H-23). Для каждого требования — кейс с драйвером в docs/cases/h13-reliability/, покрывающий все его критерии acceptance (R-H52: AC-1..AC-3; R-H53: AC-1..AC-3; R-H54: AC-1..AC-3; R-H55: AC-1..AC-3). Проверять через публичные модули/интерфейсы продукта, не через чтение исходного текста: reconcile по триггеру и blocked с причиной/сессией, сохранение результата до завершения и прерванный task_wait, явный маршрут без молчаливой подмены с раздельными ошибками probe/авторизации, механическая правка scope с сохранением human-слоя и понятным отказом. Измерь красный на прошлой версии: изолированная Git-копия с другим коммитом (commit 0b06be320549fd599f365a03bcda85d404210cfc или ближайший до H13; git clone/worktree с .git, не git archive) в /tmp, тот же драйвер и команда; красный должен упасть по реальной причине. Затем зелёный на текущих исходниках. Не правь продуктовый код, профиль, state, план и анализ; не устанавливай пакеты, не перезапускай :3080. Запиши кейсы purpose acceptance, automated, linkedTaskId: R-H52 -> task-mxxahhs9-vciz2z, R-H53 -> task-mxxarswq-wxtrw8 (и task-mxxaujpp-1c2rtp), R-H54 -> task-mxxb1rh0-1s3rwm, R-H55 -> task-mxxb3ix3-6gp6hs; назови требования и coveredCriterionIds. Запусти case_verify для R-H52–R-H55, case_gate по связанным задачам, верни runId, команды/вывод/коды, статусы кейсов и что не проверено (живая установленная сборка :3080 не измеряется без разрешения на установку/перезапуск).
