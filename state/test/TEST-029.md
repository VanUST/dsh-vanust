---
id: TEST-029
kind: test
title: "Вердикт по требованию принимается только от тестировщика, по плану — только от архитектора"
status: verified
revision: 10
createdAt: 2026-12-15T13:10:44.595Z
updatedAt: 2026-12-16T09:39:21.782Z
authorRole: tester
caseId: verdikt-po-trebovaniyu-prinimaetsya-tolko-ot-testirovshchika
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzwjf-wwu83-1:green:pass, mxoq0ryq-l5rca-1:red:fail, mxoq1hod-m5gsf-1:green:pass, mxpwjz4b-2t209-1:green:pass, mxpxfk70-gba9e-1:red:fail, mxpxi665-8mq2o-1:green:pass, mxpxptkz-gita0-1:red:fail, mxpxv3g2-7uxdz-1:green:pass]
frozenHash: 5c6bf322e7eb90a498fb59b39d21fa2907bd1babc4a844a24e67443acb8eb3b9
reqId: R-VERDICT
testPath: tests/cases/requirements-batch.test.mjs
---

Вердикт по требованию имеет силу только от тестировщика: с ролью не тестировщика он отвергается при закрытии задачи и при прямом подтверждении; вердикт по плану — только от архитектора с отпечатками плана и реестра (R-VERDICT).
