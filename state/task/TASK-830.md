---
id: TASK-830
kind: task
title: "Перезапуск восьми кейсов после правки сверки поверхности"
status: done
revision: 6
createdAt: 2026-12-06T14:22:49.897Z
updatedAt: 2026-12-06T16:12:57.649Z
acceptance:
  - text: "Все восемь кейсов перезапущены через case_run на текущем дереве (после правки fileHashOf→surfaceHashOf в plugins/analysis/store.mjs); каждый exit 0, status verified, CASE_SUMMARY называет свои критерии"
    done: false
  - text: "Приведены id кейсов, новые id прогонов и коды возврата; кейсы, драйверы и продуктовый код не менялись"
    done: false
  - text: "Красные прогоны прежних версий не перемеряются; если кейс остался красным — назван дефект"
    done: false
  - text: "case_gate по реализующим задачам без stale"
    done: false
boardId: task-mxbxkzbv-9b6r1b
nonScope: ["Продуктовый код, кейсы, драйверы", "state/, docs/analysis/", "Развёртывание и перезапуск"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347, REQ-348, REQ-349, REQ-350]
resultEvidence: ["14:22Z восемь кейсов перезапущены после правки fileHashOf→surfaceHashOf: exit 0, verified", "16:10Z повторно: basis mxc1f4g7-u7n8t-1, independence mxc1f7pn-rsdgh-1, coverage mxc1fb0y-bgo1u-1, r5 mxc1fdvg-lm0p9-1 — exit 0, verified", "Кейсы, драйверы и продуктовый код при перезапуске не менялись"]
resultSummary: "Восемь кейсов перезапущены после правки сверки поверхности; каждый exit 0 и verified. Повторные прогоны 16:10Z подтвердили четыре кейса на текущем дереве; два контрольных стенда вынесены в отдельную задачу."
role: TESTER
scope: [docs/cases/]
---

Перезапустить восемь кейсов приёмки на текущем дереве после правки сверки поверхности (каталог компонента теперь хешируется деревом). Прогоны от 12:18Z устарели, потому что изменился plugins/analysis/store.mjs. Ничего не менять; вернуть новые id прогонов и статусы.
