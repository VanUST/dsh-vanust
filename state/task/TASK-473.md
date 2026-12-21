---
id: TASK-473
kind: task
title: "H03 — переизмерить кейсы после правки источника документа"
status: done
revision: 8
createdAt: 2026-12-18T13:35:11.704Z
updatedAt: 2026-12-18T13:51:51.682Z
acceptance:
  - text: "Все три кейса H03 verified без drift, новые green runId записаны, вердикты требований обновлены; case_gate без блокеров."
    done: false
boardId: task-mxt162cv-jbyx94
chore: true
choreReason: "Повторная приёмка кейсов H03 после изменения поверхности plugins/analysis; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md", "Не перезапускать :3080; не менять статус H03; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green runIds: mxt16thq-dzw1k-1 (rights), mxt16vas-e97bk-1 (versions), mxt16wcj-cl1cf-1 (rules) — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63", "Вердикты обновлены для R-H04, R-H05, R-H06, R-H24"]
resultSummary: "Все три кейса H03 переизмерены green на текущем дереве (exit 0): rights mxt16thq-dzw1k-1, versions mxt16vas-e97bk-1, rules mxt16wcj-cl1cf-1; вердикты R-H04, R-H05, R-H06, R-H24 обновлены, case_gate ok true без блокеров. Кейсы и продукт не менялись."
role: TESTER
scope: [docs/cases/]
---

После последней правки plugins/analysis/lib/analysis-document-intake.mjs (сохранение source.kind document и порядок записи с согласием последним) переизмерь case_run green для docs/cases/h03-consent/{rights.mjs,versions.mjs,rules.mjs} на текущем дереве, обнови вердикты case_verify для R-H04, R-H05, R-H06, R-H24 новыми runId; кейсы и продукт не меняй, red не перемеряй. Верни новые runId, вывод, коды возврата и case_gate по task-mxqa10f6-3rod5q.
