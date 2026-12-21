---
id: TASK-492
kind: task
title: "H03 — проверить подмену черновика другим документом"
status: done
revision: 8
createdAt: 2026-12-18T15:02:19.123Z
updatedAt: 2026-12-18T16:32:20.501Z
acceptance:
  - text: "Кейс проверяет смену заголовка/критерия другим документом и повтор исходного без operation_id_conflict; три кейса red exit 1, green exit 0, вердикты обновлены, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt4a3jx-jh1ok1
chore: true
choreReason: "Расширение и переизмерение независимых кейсов H03 по находке седьмого ревью; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: mxt4bbda-cghlr-1, mxt4bck4-dhfkn-1, mxt4bdmn-xjd2j-1 — exit 1", "green: mxt4bgdf-22ot7-1 (rights), mxt4bhi5-qbt15-1 (versions), mxt4bio6-95fq4-1 (rules) — exit 0", "rules: otherDraftKept true, originalRepeat true, sectionPending 1, dataFailed true, brokenRefused R-BROKEN, changedRetry true, intakeRepeat true, gateAfter true", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63"]
resultSummary: "rules.mjs расширен сценарием подмены черновика другим документом: DOC9 с тем же id, другим заголовком и критерием не заменил раздел/хеш/поля DOC8 и не занял operationId; повтор DOC8 подтвердил исходное требование без operation_id_conflict, кейс и операция по одному разу. Все три кейса H03: red exit 1, green exit 0; вердикты обновлены; case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправления H03 по седьмому ревью расширь docs/cases/h03-consent/rules.mjs: другой документ с тем же id требования меняет заголовок или критерий — черновик не заменяется, раздел/хеш/поля не подменяются, operationId не занимается; повтор исходного документа после восстановления подтверждает исходное требование без operation_id_conflict. Переизмерь red на копии без H03 (/tmp/h03-red-2-mxqat0 или новая) и green всех трёх кейсов на текущем дереве, обнови case_verify R-H04/R-H05/R-H06/R-H24 и case_gate по task-mxqa10f6-3rod5q. Продукт и кейсы вне docs/cases не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
