---
id: TEST-091
kind: test
title: "H07: читаемый список требований, одно редактирование и быстрые действия"
status: verified
revision: 6
createdAt: 2026-12-22T16:24:24.646Z
updatedAt: 2026-12-23T12:15:44.439Z
authorRole: tester
caseId: h07-chitaemyy-spisok-trebovaniy-odno-redaktirovanie-i-bystry
command: "node docs/cases/h07-panel/edit.mjs"
evidenceRefs: [mxywzzkt-u6fcb-1:red:fail, mxyx2dgc-9avzb-1:green:pass, mxyxmz9f-8uxgu-1:green:pass, my02pgy0-vfb98-1:green:pass, my03j0i6-kg0i1-1:green:pass]
frozenHash: 075a4c32e3b3d957f4cc8ddd5b4cba2bb90d8037d150f9f43e5dc65a5f53e3ea
reqId: R-H34
testPath: docs/cases/h07-panel/edit.mjs
---

R-H34 AC-1/AC-2/AC-3: требование читается в списке без открытия перегруженной формы; OPEN и EDIT не дублируются, одна кнопка Edit открывает все подробности; быстрые действия меняют состояние или удаляют без открытия окна с небыстрыми действиями.
