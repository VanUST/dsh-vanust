---
id: TASK-486
kind: task
title: "H03 — покрыть повтор изменённого требования и переизмерить"
status: done
revision: 8
createdAt: 2026-12-18T14:43:44.537Z
updatedAt: 2026-12-18T14:54:14.199Z
acceptance:
  - text: "Кейс проверяет повтор изменённого подтверждённого требования после отказа и смену раздела документа; три кейса H03 имеют red exit 1 и green exit 0, вердикты обновлены, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt3m7ve-a4xwb8
chore: true
choreReason: "Расширение и переизмерение независимых кейсов H03 после исправления повтора приёма документа; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: mxt3v4m0-0jkgt-1, mxt3v5wt-cmxzm-1, mxt3v70g-61j52-1 — exit 1", "green /home/iustimov/dsh-kit: mxt3v9xl-40dhf-1 (rights), mxt3vay9-me6vh-1 (versions), mxt3vc0p-fhhqh-1 (rules) — exit 0", "rules: changedRetry true, sectionChanged true, brokenRefused R-BROKEN, intakeCaseRefused 1, intakeRepeat true, gateAfter true", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63"]
resultSummary: "rules.mjs расширен сценариями изменённого подтверждённого требования (отказ кейса → черновик → повтор с тем же operationId → подтверждение один раз и ready), смены раздела документа (старый черновик не подтверждается) и отказа разбора (R-BROKEN не сохранён). Все три кейса H03: red exit 1 на копии без H03, green exit 0; вердикты R-H04/R-H05/R-H06/R-H24 обновлены; case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправления H03 по пятому ревью: расширь docs/cases/h03-consent/rules.mjs сценарием, где ранее подтверждённое требование изменено документом, запись кейса отклонена, требование остаётся черновиком, после восстановления повтор с тем же operationId подтверждает его один раз и запись снова ready; проверь также смену раздела документа (отказ) и что отказанное разбором требование не подтверждается. Переизмерь red на копии без H03 (обнови /tmp/h03-red-2-mxqat0 или новую) и green всех трёх кейсов на текущем дереве, обнови case_verify R-H04/R-H05/R-H06/R-H24 новыми runId, case_gate по task-mxqa10f6-3rod5q. Продукт и кейсы вне docs/cases не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
