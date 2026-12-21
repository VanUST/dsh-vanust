---
id: TASK-483
kind: task
title: "H03 — переизмерить кейсы после правки черновиков"
status: done
revision: 8
createdAt: 2026-12-18T14:34:24.787Z
updatedAt: 2026-12-18T14:44:30.399Z
acceptance:
  - text: "Три кейса H03 verified без drift, новые green runId записаны, вердикты обновлены, case_gate без блокеров."
    done: false
boardId: task-mxt3a7t8-v1pxok
chore: true
choreReason: "Повторная приёмка кейсов H03 после изменения поверхности plugins/analysis; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green: mxt3hcwc-jbxwt-1, mxt3he4y-5wm5b-1, mxt3hfs3-fqkl4-1 — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63", "Кейсы rights/versions/rules verified, вердикты обновлены"]
resultSummary: "После правки analysis-mask.mjs (черновик-предложение в готовой записи) все три кейса H03 переизмерены green на текущем дереве: mxt3hcwc-jbxwt-1 (rights), mxt3he4y-5wm5b-1 (versions), mxt3hfs3-fqkl4-1 (rules), exit 0; вердикты R-H04/R-H05/R-H06/R-H24 обновлены; case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После правки plugins/analysis/lib/analysis-mask.mjs (черновик-предложение в готовой записи) переизмерь case_run green для docs/cases/h03-consent/{rights.mjs,versions.mjs,rules.mjs} на текущем дереве, обнови case_verify R-H04/R-H05/R-H06/R-H24 новыми runId; проверь case_gate по task-mxqa10f6-3rod5q. Кейсы и продукт не меняй; red не перемеряй. Верни runId, вывод, коды возврата, case_gate и что не проверено.
