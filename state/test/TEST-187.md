---
id: TEST-187
kind: test
title: "Сигнал разрыва виден владельцу в проекции и панели"
status: verified
revision: 3
createdAt: 2026-12-03T19:59:31.614Z
updatedAt: 2026-12-03T19:59:49.838Z
authorRole: tester
caseId: signal-razryva-viden-vladeltsu-v-proektsii-i-paneli
command: "node docs/cases/drivers/t-live-e3.mjs"
evidenceRefs: [mx7zaxl4-b1lfw-1:red:fail, mx7zazg0-5rx54-1:green:pass]
frozenHash: a32d26e3aefb6fd9822df70a99af82fb391350a608d19d771c5f07f7e2bf4e8e
reqId: REQ-334
testPath: docs/cases/drivers/t-live-e3.mjs
---

E3 AC-3: сигнал виден владельцу — проекция строки несёт break, панель показывает «waits for the owner».
