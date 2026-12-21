---
id: TASK-465
kind: task
title: "H03 — измерить red/green кейсов согласия и записать вердикты"
status: done
revision: 8
createdAt: 2026-12-16T15:31:51.043Z
updatedAt: 2026-12-18T13:21:34.364Z
acceptance:
  - text: "Оба кейса H03 имеют измеренные red (прежняя версия, exit 1) и green (текущее дерево, exit 0) с case_run, status verified; вердикты требований записаны; case_gate по H03 проходит."
    done: false
boardId: task-mxqagdhz-8ncq6f
chore: true
choreReason: "Измерение красного/зелёного прогонов и вердикты H03 после реализации; это приёмка, а не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md", "Не перезапускать :3080; не менять статус H03; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run red: /tmp/h03-red-mxqagdhz, runId mxqahu91-bp8ht-1 и mxqahvw7-gnjw3-1 — exit 1", "case_run green: /home/iustimov/dsh-kit, runId mxqahyxf-j080z-1 (rights) и mxqai09c-kw3bh-1 (versions) — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null", "case_verify: rights → R-H04, R-H06 (AC-1), R-H24 (AC-1/AC-2); versions → R-H05, R-H06 (AC-2), R-H24 (AC-2)"]
resultSummary: "Оба кейса H03 измерены: red на копии без изменений H03 (exit 1, runId mxqahu91-bp8ht-1 и mxqahvw7-gnjw3-1), green на текущем дереве (exit 0, mxqahyxf-j080z-1 и mxqai09c-kw3bh-1); кейсы verified (rev 6), вердикты R-H04, R-H05, R-H06, R-H24 записаны, case_gate ok true без блокеров. Продукт, кейсы и state не менялись."
role: TESTER
scope: [docs/cases/]
---

Измерь независимую приёмку H03: подготовь в /tmp копию текущего дерева без изменений H03 (сохранив H02 и остальное; верни к HEAD только файлы H03 products/analysis изменил: plugins/analysis/lib/{analysis-basis,analysis-mask,analysis-check,analysis-service-write}.mjs — проверь git diff) и прогони case_run red (redSource wrong-product, cwd копии, exit 1) для docs/cases/h03-consent/rights.mjs и versions.mjs; затем case_run green в рабочем дереве (exit 0). После green запиши case_verify (вердикты acceptance seat) по требованиям, которые реально подтверждают прогоны: R-H04 (rights), R-H05 (versions), R-H06 (версии/права по критериям), R-H24; не выдумывай покрытие и не меняй продукт/кейсы. Верни runId, вывод, коды возврата, case_gate по task-mxqa10f6-3rod5q.
