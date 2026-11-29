---
id: TEST-137
kind: test
title: "Оркестратор правит свои кейсы, но не снимает их"
status: verified
revision: 7
createdAt: 2026-11-29T13:04:27.871Z
updatedAt: 2026-11-29T13:12:41.601Z
authorRole: backend
caseId: orkestrator-pravit-tolko-svoi-keysy
command: "node docs/cases/drivers/role-tools.mjs"
evidenceRefs: [mx1uphrt-ink7i-1:red:fail, mx1upm40-jq7zi-1:green:pass, mx1uzx58-olrdj-1:red:fail, mx1uzzua-e0ffd-1:green:pass]
frozenHash: d6065f2713e65f14ef1dc82b44171db9513b0b77777f3fdd71dca6d487d920de
reqId: REQ-179
testPath: docs/cases/drivers/role-tools.mjs
---

REQ-179: владелец кейса правит свои записи, но снятие остаётся полномочием владельца библиотеки. Оркестратор получает case_update (перепривязка к требованию, смена назначения) и не получает case_deprecate; чужая запись по-прежнему AUTHOR_ONLY.
