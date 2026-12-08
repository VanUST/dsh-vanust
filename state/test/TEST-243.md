---
id: TEST-243
kind: test
title: r2-paketnoe-zakrytie-svoy-progon-svoey-zadache
status: verified
revision: 7
createdAt: 2026-12-08T12:35:33.102Z
updatedAt: 2026-12-08T12:39:26.570Z
authorRole: tester
caseId: r2-paketnoe-zakrytie-svoy-progon-svoey-zadache
command: "node docs/cases/drivers/r2-batch-close-independence.mjs"
evidenceRefs: [mxeon0gi-7u76a-1:green:fail, mxeopii3-jj4vc-1:green:pass, mxeoqses-fpeg1-1:red:fail, mxeoqvw1-g7f0c-1:green:pass, mxeorw0t-6ux08-1:green:pass]
frozenHash: 3d717a8f363a33e2eb25d64daf24acc52683a9023e38b46be69821fc6baf03fa
reqId: R-2
testPath: docs/cases/drivers/r2-batch-close-independence.mjs
---

R-2: закрытие задачи подтверждает требование только её собственным принятым прогоном; пакетное закрытие берёт прогон каждой задачи из results[].runs; общий resultRuns не подтверждает соседнюю задачу; прямой analysis_upsert proofRuns отклоняет чужой прогон.
