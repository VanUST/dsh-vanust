---
id: TEST-056
kind: test
title: "Удаление требования пишет надгробие, закрывает задачу первой и replay помечает строку удалённой"
status: verified
revision: 5
createdAt: 2026-12-16T11:17:00.253Z
updatedAt: 2026-12-16T11:27:05.699Z
authorRole: tester
caseId: udalenie-trebovaniya-pishet-nadgrobie-zakryvaet-zadachu-perv
command: "node --test plugins/analysis/test/manual-control.test.mjs"
evidenceRefs: [mxq1d140-klrp3-1:red:fail, mxq1d6kp-awq7a-1:green:pass, mxq1p66y-p72m4-1:green:pass]
frozenHash: 47487df8ad69401ae8fce739db3c016b17c5effea5045daab5aca46ad6f1e1a3
reqId: R-CONTROL
testPath: plugins/analysis/test/manual-control.test.mjs
---

Удаление требования через его службу пишет надгробие с причиной и автором, сначала закрывает задачу доски и сообщает осиротевшие кейсы; replay восстанавливает историю с помеченной удалённой строкой. Критерии R-CONTROL AC-1 и AC-2.
