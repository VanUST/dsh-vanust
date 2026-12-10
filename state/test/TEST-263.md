---
id: TEST-263
kind: test
title: "OV-5: требование с одиннадцатью задачами не принимает новую без разрешения"
status: verified
revision: 6
createdAt: 2026-12-09T14:30:52.349Z
updatedAt: 2026-12-09T14:35:47.580Z
authorRole: tester
caseId: ov-5-trebovanie-s-odinnadtsatyu-zadachami-ne-prinimaet-novuy
command: "node docs/cases/drivers/ov5-requirement-limit.mjs"
evidenceRefs: [mxg878e6-gkijh-1:red:fail, mxg87h9q-tkqi6-1:green:pass, mxg8d6ux-ihnbf-1:red:fail, mxg8dcep-oknaw-1:green:pass]
frozenHash: b18b3da4137078ac48137f1125f0c588a101541c813111c2644bf6a0f2387486
reqId: OV-5
testPath: docs/cases/drivers/ov5-requirement-limit.mjs
---

Требование, на котором висит больше десяти задач, не принимает новую задачу; владелец может разрешить привязку явно.
