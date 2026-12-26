---
id: TEST-319
kind: test
title: "H16: кеш корпуса сессий и прямой stat при загрузке одной сессии"
status: verified
revision: 3
createdAt: 2026-12-22T13:24:44.423Z
updatedAt: 2026-12-22T13:26:03.684Z
authorRole: tester
caseId: h16-kesh-korpusa-sessiy-i-pryamoy-stat-pri-zagruzke-odnoy-se
command: "node docs/cases/h16-session-corpus/load.mjs"
evidenceRefs: [mxyqkwap-rp6vt-1:red:fail, mxyqlr87-2n69g-1:green:pass]
frozenHash: c08676fb1643dceb42a263aa89b106256265333c4d38d5ff4b72259036b24f27
reqId: R-H58
testPath: docs/cases/h16-session-corpus/load.mjs
---

R-H58: load одной сессии читает заголовок через persistence.stat без полного persistence.list; список сессий кешируется и инвалидируется на session/created и session/event, новая сессия видна сразу; времена загрузки и листинга снижены, подтверждено замером.
