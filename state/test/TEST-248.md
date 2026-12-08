---
id: TEST-248
kind: test
title: r3-sliyanie-zapisi-analiza-po-id
status: verified
revision: 3
createdAt: 2026-12-08T15:58:46.456Z
updatedAt: 2026-12-08T15:58:56.774Z
authorRole: tester
caseId: r3-sliyanie-zapisi-analiza-po-id
command: "node docs/cases/drivers/r3-merge-analysis-by-id.mjs"
evidenceRefs: [mxevwcuk-y94af-1:red:fail, mxevwgd9-rasd2-1:green:pass]
frozenHash: 0d820e8464ff1441f1d691a64c7cc520077d92dfbc3f340495370e1818164bde
reqId: R-3
testPath: docs/cases/drivers/r3-merge-analysis-by-id.mjs
---

Запись анализа сливает требования и трассу по id: правка одного требования не требует присылать все и не теряет связи задач; патч одной строки трассы сохраняет остальные; неназванное требование не удаляется молча (только статусом).
