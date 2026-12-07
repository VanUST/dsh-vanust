---
id: TEST-226
kind: test
title: "привязка к задаче пишет контракт вызова в строку и бриф"
status: verified
revision: 4
createdAt: 2026-12-06T18:38:34.214Z
updatedAt: 2026-12-06T18:42:05.313Z
authorRole: backend
caseId: privyazka-k-zadache-pishet-kontrakt-vyzova-v-stroku-i-brif
command: "node --test plugins/orchestrator/test/session-reuse.test.mjs"
evidenceRefs: [mxc6rfa4-0lp0e-1:green:pass, mxc6t541-kr7g6-1:green:pass, mxc6ujtc-ifvak-1:green:pass]
frozenHash: cced060025346f014d687797468185b921112d73a7c8db279df01dce287ad506
reqId: REQ-348
testPath: plugins/orchestrator/test/session-reuse.test.mjs
---

delegate_task with taskId must write the call's title, objective, acceptance, scope, non-scope and constraints onto the task row, so the brief the specialist receives is the contract of this call and not the previous one; the done flag of an unchanged criterion survives the update (REQ-348).
