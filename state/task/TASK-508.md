---
id: TASK-508
kind: task
title: "H05 — независимо переизмерить исправленный повтор"
status: done
revision: 8
createdAt: 2026-12-19T08:43:49.629Z
updatedAt: 2026-12-19T08:51:36.136Z
acceptance:
  - text: "Изменённый retry.mjs перепривязан, red exit 1 и green exit 0 у всех кейсов H05 измерены тестировщиком, вердикты обновлены, case_gate по H05 ok true без блокеров; названо непроверенное."
    done: false
boardId: task-mxu66yv9-r22etk
chore: true
choreReason: "Независимая переприёмка H05 после исправления повтора; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h05-red-verification: mxu68nfy-gbiey-1, mxu68ri9-luhsz-1, mxu68swo-49qci-1, mxu68x0j-eu8ga-1 — exit 1", "green: mxu6926y-033dh-1 (acceptance), mxu694wj-53hbb-1 (preparation), mxu69b4l-zl9zg-1 (retry), mxu69ml2-t2zus-1 (scenario) — exit 0", "case_gate task-mxt5k62c-di7hbl → ok true, blockers [], drift null, checked 71", "case_update retry testPath → docs/cases/h05-verification/retry.mjs; вердикты обновлены"]
resultSummary: "TESTER перепривязал retry.mjs и независимо переизмерил все четыре кейса H05: red exit 1 на копии без H05, green exit 0 на текущем дереве; вердикты R-H12/R-H13/R-H14/R-H27 обновлены; case_gate по H05 ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправления H05 (runner.mjs: открытые строки по отсутствию более позднего успешного прогона, повтор выполняет prepareCommand, RETRY_NOTHING на втором повторе; retry.mjs дополнен): перепривяжи изменённый тест через case_update {testPath} к docs/cases/h05-verification/retry.mjs, переизмерь red на копии с прежним поведением runId===null (или копии без H05) и green всех трёх/четырёх кейсов H05 на текущем дереве, обнови case_verify R-H12/R-H13/R-H14/R-H27 новыми runId (включая агрегатный кейс после исправления), проверь case_gate по task-mxt5k62c-di7hbl. Продукт и драйверы не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
