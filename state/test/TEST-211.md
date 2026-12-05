---
id: TEST-211
kind: test
title: "I-1/I-2: приём требования из сообщения и автоархив — черновик, подтверждение, архив"
status: verified
revision: 8
createdAt: 2026-12-04T17:56:42.911Z
updatedAt: 2026-12-04T18:43:52.588Z
authorRole: tester
caseId: i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher
command: "node docs/cases/drivers/t-live-intake.mjs"
evidenceRefs: [mx9aclc3-k2ezn-1:red:fail, mx9acmyj-ynooc-1:green:pass, mx9bzi5g-mjad9-1:red:fail, mx9bzkgs-brs2k-1:green:pass, mx9c136i-pcahn-1:red:fail, mx9c15nr-84nmz-1:green:pass]
frozenHash: c0419165c7ca66907e78fb81309271284b5c68fcdb3898ca155ce7ce76152acc
reqId: REQ-340
testPath: docs/cases/drivers/t-live-intake.mjs
---

I-1 и I-2: одно сообщение владельца превращается в черновик требования с дословной цитатой, без подтверждения не становится действующим, подтверждение одной операцией создаёт требование с цитатой и зеркалом; требование, которое долго не двигалось, уходит в автоархив с датой и причиной, ушедшие видны отдельным списком, действующее и доказанное автоархив не трогает.
