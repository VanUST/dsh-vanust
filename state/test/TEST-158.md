---
id: TEST-158
kind: test
title: "Расхождение строкой и словом в шапке, неизвестное не ноль"
status: verified
revision: 4
createdAt: 2026-12-02T21:07:51.864Z
updatedAt: 2026-12-02T21:31:11.373Z
authorRole: tester
caseId: raskhozhdenie-strokoy-i-slovom-v-shapke-neizvestnoe-ne-nol
command: "node docs/cases/drivers/t-live-panel-0178.mjs"
evidenceRefs: [mx6mgooi-hbqww-1:green:pass, mx6mv63x-h2rq3-1:red:fail, mx6n2wqm-47jly-1:green:pass]
frozenHash: bded7f825126544f848b1f7d2382184f3352280c840f67a056f13803519ada03
reqId: REQ-328
testPath: docs/cases/drivers/t-live-panel-0178.mjs
---

Расхождение показано строкой и словом в шапке, с status/count/changes/running/installed; без данных — «не измерено» и null, не 0.
