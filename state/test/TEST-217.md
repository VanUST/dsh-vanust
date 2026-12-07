---
id: TEST-217
kind: test
title: "Независимый прогон подтверждает требование, самопроверка и прямой статус — нет"
status: verified
revision: 8
createdAt: 2026-12-06T10:53:20.443Z
updatedAt: 2026-12-06T16:10:11.917Z
authorRole: tester
caseId: nezavisimyy-progon-podtverzhdaet-trebovanie-samoproverka-i-p
command: "node docs/cases/drivers/t-accept-independence.mjs"
evidenceRefs: [mxbq3uwt-z2580-1:green:fail, mxbq3z1v-ve7v3-1:red:fail, mxbqcnwk-ivu33-1:green:pass, mxbt5gir-k7wsa-1:green:pass, mxbxlchu-qyar6-1:green:pass, mxby6vxq-w7ie7-1:green:pass, mxc1f7pn-rsdgh-1:green:pass]
frozenHash: b35f5076bb4b821f7cb4cd3a164503e1394172e00f4e99ac688ad5b2eb8caa23
reqId: REQ-347
testPath: docs/cases/drivers/t-accept-independence.mjs
---

R-2/R2-AC-1..4 и R5-AC-2: требование подтверждается только измеренным независимым прогоном с контрольным отказом, в трассировке виден именно его runId; самопроверка и прямой перевод в proven отклоняются без записи; прежнее доказательство сохраняется; поздний измеренный отказ отличим от контрольного и от сбоя до запуска.
