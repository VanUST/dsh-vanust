---
id: TEST-258
kind: test
title: "Разрешение владельца доходит до проверки задачи"
status: verified
revision: 6
createdAt: 2026-12-09T13:25:53.927Z
updatedAt: 2026-12-09T13:28:21.512Z
authorRole: tester
caseId: razreshenie-vladeltsa-dokhodit-do-proverki-zadachi
command: "node docs/cases/drivers/shelf-owner-waiver.mjs"
evidenceRefs: [mxg5vped-1eoy7-1:red:fail, mxg5vvfk-epuet-1:green:pass, mxg5wxwx-ps0lr-1:green:pass, mxg5yn3r-9wyfy-1:red:fail]
frozenHash: 367790ab37925b6a81b8de64b931337dc5c91224abe5c7af49b4f35cbe6a9a74
reqId: REQ-373
testPath: docs/cases/drivers/shelf-owner-waiver.mjs
---

Владелец может разрешить привязку новой задачи к требованию с одиннадцатью задачами; разрешение доходит до проверки и снимает requirement_task_limit.
