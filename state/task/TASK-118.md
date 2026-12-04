---
id: TASK-118
kind: task
title: "Кейс приёмки L-1: человеческий слой записи"
status: done
revision: 5
createdAt: 2026-12-04T17:28:01.281Z
updatedAt: 2026-12-04T17:39:50.543Z
acceptance:
  - text: "Кейс L-1 записан, привязан к task-mx98plux-8t0gg8, automated с реальным драйвером и командой, покрывает все критерии REQ-017."
    done: false
  - text: "Красный на копии дерева без правки (HEAD) и зелёный на рабочем дереве измерены и записаны; кейс verified."
    done: false
  - text: "case_gate по task-mx98plux-8t0gg8 без блокеров после прогона."
    done: false
boardId: task-mx99bkjk-y1b9cu
nonScope: ["Не менять драйвер, тесты, продуктовый код", "Не устанавливать архивы и не перезапускать 3080"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-017]
resultEvidence: ["Кейс l-1-zapis-govorit-na-yazyke-vladeltsa-human-sloy-i-pravila-f (TEST-070) rev 3: verified, linkedTaskId task-mx98plux-8t0gg8, testHash 07a62f2d…", "Красный mx99c6gi-bvm5j-1 в /tmp/lang-old (HEAD d83fa9be без human): exit 1, 2/2 падают", "Зелёный mx99c8nj-zn30l-1 на рабочем дереве: exit 0, 2/2, coveredCriterionIds REQ-017-C01…C03", "docs/analysis/init-language.json rev 18 — требование L-1 proven, evidence runId mx99c8nj-zn30l-1"]
resultSummary: "Кейс L-1 записан и измерен: красный на копии HEAD без human-слоя (exit 1, 2/2), зелёный на рабочем дереве (exit 0, 2/2, все три критерия REQ-017); case_gate по TASK-117 чист, закрытие B14 приняло прогон и L-1 стало proven."
role: TESTER
scope: [docs/cases/]
---

Записать кейс приёмки требования L-1 (человеческий слой записи) и измерить его: красный на дереве без правки, зелёный на рабочем.

1. Написать драйвер `docs/cases/drivers/t-live-language.mjs`: запускает `node --test tests/b14/human.test.mjs` и `node scripts/emit-language-rules.mjs --check`, сводит результаты и печатает `CASE_SUMMARY` с `metrics` и `coveredCriterionIds` по всем критериям REQ-017; exit 0 только если обе команды прошли.
2. Красный: копия дерева без правки (`git archive HEAD | tar -x -C /tmp/lang-old`), в неё — драйвер и `tests/b14/`; запустить драйвер. Ожидается exit 1: старый код не знает поля human. Записать через `case_run` (mode red, cwd копии, `redSource: "wrong-product"`, без контроля).
3. Зелёный: драйвер на рабочем дереве; ожидается exit 0, все критерии названы. Записать через `case_run` (mode green, `taskId: task-mx98plux-8t0gg8`, expectedRevision из `case_get`).
4. `case_record`: `testPath: docs/cases/drivers/t-live-language.mjs`, `runCommand: node docs/cases/drivers/t-live-language.mjs`, `criterionId` — первый критерий REQ-017, `coveredCriterionIds` — все, `reqId: REQ-017`, `linkedTaskId: task-mx98plux-8t0gg8`, `surfaceFiles` — `plugins/analysis/package.json`, `plugins/test-cases/package.json`, `plugins/taskboard/package.json`, `realismReviewedBy: "orchestrator"`, `realismReviewedAt` — текущее время, `failsWhen`/`trigger`/`oracle`/`realism` по L-1.
5. `case_gate` по `task-mx98plux-8t0gg8` — без блокеров.

Верни: id кейса, id красного и зелёного прогонов, вывод CASE_SUMMARY, вывод `case_gate`, что не проверено. Задачи не закрывай.
