---
id: TEST-046
kind: test
title: "Неоднозначная задача уходит в blocked с причиной разрыва"
status: verified
revision: 3
createdAt: 2026-12-03T19:59:30.989Z
updatedAt: 2026-12-03T19:59:38.269Z
authorRole: tester
caseId: neodnoznachnaya-zadacha-ukhodit-v-blocked-s-prichinoy-razryv
command: "node docs/cases/drivers/t-live-e3.mjs"
evidenceRefs: [mx7zaoe4-q9xxj-1:red:fail, mx7zaqie-c2ri2-1:green:pass]
frozenHash: a32d26e3aefb6fd9822df70a99af82fb391350a608d19d771c5f07f7e2bf4e8e
reqId: REQ-013
testPath: docs/cases/drivers/t-live-e3.mjs
---

E3 AC-1: неоднозначная задача останавливает исполнение — строка уходит в blocked с причиной, а не продолжает домысел.
