---
id: TEST-138
kind: test
title: "A fallen proof returns the same requirement to work"
status: verified
revision: 3
createdAt: 2026-11-29T16:46:31.602Z
updatedAt: 2026-11-29T16:46:39.103Z
authorRole: tester
caseId: a-fallen-proof-returns-the-same-requirement-to-work
command: "node --test plugins/project-state/test/panel-proof-return.test.mjs plugins/project-state/test/views.test.mjs"
evidenceRefs: [mx22n2ar-t1u2v-1:red:fail, mx22n4tq-c10rn-1:green:pass]
frozenHash: 50b9f7b1c434de5653ddf520ef41bce0ed4b5a2a6c04c5c99870b883cc352b81
reqId: REQ-316
testPath: plugins/project-state/test/panel-proof-return.test.mjs
---

REQ-316: упавшее доказательство возвращает то же требование в работу, а не создаёт новое: требование видно как требующее работы, причина названа, инициатива снова в разделе «с работой», новой записи анализа и строки плана нет.
