---
id: TEST-354
kind: test
title: "REQ-006: только роль архитектора пишет поля плана и решения, остальные получают owner_only_field"
status: verified
revision: 3
createdAt: 2026-12-24T11:17:41.563Z
updatedAt: 2026-12-24T11:17:50.809Z
authorRole: tester
caseId: req-006-tolko-rol-arkhitektora-pishet-polya-plana-i-resheniy
command: "node docs/cases/h32-req006/check.mjs"
evidenceRefs: [my1gwjq4-8xrz0-1:red:fail, my1gwlfu-qn5dc-1:green:pass]
frozenHash: cfaf27de83bf206e2c39d0575468b9faee172ef7df77ef24e3c5e80006d49691
reqId: REQ-369
testPath: docs/cases/h32-req006/check.mjs
---

REQ-006: архитектор может записать title, requestedSolution, businessOutcome, process, architecture, sizing и decisions; backend/orchestrator получают owner_only_field; текст требований, основание и согласования остаются владельцу.
