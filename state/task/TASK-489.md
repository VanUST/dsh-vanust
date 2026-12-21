---
id: TASK-489
kind: task
title: "H03 — проверить смену раздела и сохранность изменений"
status: done
revision: 8
createdAt: 2026-12-18T14:53:49.188Z
updatedAt: 2026-12-18T15:02:44.136Z
acceptance:
  - text: "Кейс проверяет смену раздела с сохранением черновика и незакрытого изменения и отсутствием завершённой операции, отказ первой записи данных и разбора единственного требования; три кейса red exit 1, green exit 0, вердикты обновлены, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt3z64w-qbnkvq
chore: true
choreReason: "Расширение и переизмерение независимых кейсов H03 по находке шестого ревью; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: mxt4048h-rsh92-1, mxt405fy-u0sno-1, mxt406lf-1fu5z-1 — exit 1", "green: mxt4097e-8pfnx-1 (rights), mxt40a9o-t6vz3-1 (versions), mxt40ba6-opjgj-1 (rules) — exit 0", "rules: sectionPending 1, dataFailed true, brokenRefused R-BROKEN, sectionChanged true, changedRetry true, intakeRepeat true, gateAfter true", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63"]
resultSummary: "rules.mjs расширен по шестому ревью: при смене раздела R-OWN2 остаётся черновиком, pendingImpacts сохраняется, op-section не записывается; отказ первой записи R-DATA и отказ разбора R-BROKEN не завершают операцию; три кейса H03: red exit 1 на копии без H03, green exit 0; вердикты R-H04/R-H05/R-H06/R-H24 обновлены; case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправления H03 по шестому ревью расширь docs/cases/h03-consent/rules.mjs: при смене раздела документа требование остаётся черновиком, незакрытое изменение сохраняется (pendingImpacts не снят), операция не завершена (operationId не записан как завершённый); при отказе первой записи требований/решений операция не завершается; при отказе разбора единственному требованию операция не завершается. Переизмерь red на копии без H03 (/tmp/h03-red-2-mxqat0 или новая) и green всех трёх кейсов на текущем дереве, обнови case_verify R-H04/R-H05/R-H06/R-H24 и case_gate по task-mxqa10f6-3rod5q. Продукт и кейсы вне docs/cases не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
