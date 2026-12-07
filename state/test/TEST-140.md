---
id: TEST-140
kind: test
title: "Закрытие с принятым полным прогоном пишет доказательство и подтверждает требование"
status: verified
revision: 4
createdAt: 2026-12-02T16:16:04.445Z
updatedAt: 2026-12-02T19:17:16.026Z
authorRole: tester
caseId: zakrytie-s-prinyatym-polnym-progonom-pishet-dokazatelstvo-i
command: "node --test tests/b1/ac1-evidence-on-close.test.mjs"
evidenceRefs: [mx6bvt5j-pdyqi-1:red:fail, mx6czdfk-vgfxs-1:green:pass, mx6ice9g-nrw5x-1:green:pass]
frozenHash: 6f68946bef62f08c1227bbc8ba15760e9cbe04a8883009b9072cc8fbd7ab332c
reqId: REQ-322
testPath: tests/b1/ac1-evidence-on-close.test.mjs
---

Закрытие задачи с принятым полным прогоном пишет в trace[].tasks[].evidence объект {runId, build:{kind,hash}, finishedAt, exitCode, caseId, coveredCriterionIds} и только тогда переводит требование в proven; отказанное закрытие ничего не пишет.
