---
id: TEST-347
kind: test
title: "R-BUG-5: API задач и кейсов согласован — task_batch, delegate, redFirst, subdir case_run и case_repin"
status: verified
revision: 3
createdAt: 2026-12-23T14:10:41.972Z
updatedAt: 2026-12-23T14:10:53.297Z
authorRole: tester
caseId: r-bug-5-api-zadach-i-keysov-soglasovan-task-batch-delegate-r
command: "node docs/cases/h27-b4/check.mjs"
evidenceRefs: [my07n7wr-5g5jv-1:red:fail, my07n9r4-1qxtz-1:green:pass]
frozenHash: 814cf6f24bf02fa56c315f3287b73722a1917defef0b1251f941430518470590
reqId: R-BUG-5
testPath: docs/cases/h27-b4/check.mjs
---

R-BUG-5 AC-1/AC-2: task_batch принимает поля как task_create; acceptance строки и title у delegate; measured wrong-product red не переписывается; case_run работает из подкаталога; case_repin массово перепроверяет и сбрасывает verified/redFirst с историей; case_repin в allow-list tester.
