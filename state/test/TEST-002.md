---
id: TEST-002
kind: test
title: "Неполный, неуспешный или чужой прогон не подтверждает требование и не снимает долг"
status: verified
revision: 4
createdAt: 2026-12-02T16:16:09.500Z
updatedAt: 2026-12-02T19:17:19.603Z
authorRole: tester
caseId: nepolnyy-neuspeshnyy-ili-chuzhoy-progon-ne-podtverzhdaet-tre
command: "node --test tests/b1/ac2-inadmissible-runs.test.mjs"
evidenceRefs: [mx6bvvvf-n5xh8-1:red:fail, mx6czfe1-rosis-1:green:pass, mx6ich04-ldzer-1:green:pass]
frozenHash: 0ddc7787b6063ec794b36584dc81d0a726686d45cedce8a0f0edf9194ec556ab
reqId: REQ-001
testPath: tests/b1/ac2-inadmissible-runs.test.mjs
---

Прогон, покрывающий только часть действующих критериев требования, прогон с неуспешным кодом возврата и чужой или несуществующий runId не подтверждают требование: оно остаётся unverified и остаётся в долге.
