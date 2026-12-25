---
id: TEST-061
kind: test
title: "H03: права и согласие владельца — автор не согласует, агент не пишет согласие"
status: verified
revision: 23
createdAt: 2026-12-16T15:22:27.540Z
updatedAt: 2026-12-22T11:26:40.114Z
authorRole: tester
caseId: h03-prava-i-soglasie-vladeltsa-avtor-ne-soglasuet-agent-ne-p
command: "node docs/cases/h03-consent/rights.mjs"
evidenceRefs: [mxqahu91-bp8ht-1:red:fail, mxqahyxf-j080z-1:green:pass, mxt0s446-xlf3y-1:red:fail, mxt0s9vh-i47z7-1:green:pass, mxt16thq-dzw1k-1:green:pass, mxt1t7wz-r8911-1:red:fail, mxt1tdc8-20qdp-1:green:pass, mxt2r1cp-19xhk-1:red:fail, mxt2r6ar-1d2uq-1:green:pass, mxt3hcwc-jbxwt-1:green:pass, mxt3v4m0-0jkgt-1:red:fail, mxt3v9xl-40dhf-1:green:pass, mxt4048h-rsh92-1:red:fail, mxt4097e-8pfnx-1:green:pass, mxt4bbda-cghlr-1:red:fail, mxt4bgdf-22ot7-1:green:pass, mxymbk32-ba28q-1:green:pass]
frozenHash: 51d693369e7465b61c4d6c38f1276fe162b87fbab409ad224d1ca1ee9eca46d6
reqId: R-H04
testPath: docs/cases/h03-consent/rights.mjs
---

R-H04 AC-1/AC-2: новый документ без источника доступен для просмотра, но не для принятия; сведения об авторе не дают агенту права согласовать. R-H06 AC-1: прогоны и вердикт архитектора не означают приёмку владельцем. R-H24 AC-1/AC-2: согласованное и реализованное различимы, предложение не выдаётся за реализованное. Покрывает критерий задачи H03 AC-1.
