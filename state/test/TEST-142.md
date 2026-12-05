---
id: TEST-142
kind: test
title: "Долг считает unverified, violated и просроченные отсрочки и не даёт агенту отложить must"
status: verified
revision: 4
createdAt: 2026-12-02T16:16:15.305Z
updatedAt: 2026-12-02T19:17:22.347Z
authorRole: tester
caseId: dolg-schitaet-unverified-violated-i-prosrochennye-otsrochki
command: "node --test tests/b1/ac3-debt-statuses.test.mjs"
evidenceRefs: [mx6bvy0n-y0240-1:red:fail, mx6czhjm-cgax9-1:green:pass, mx6icj4v-syxma-1:green:pass]
frozenHash: 0f2956f4ff624cec0d19999ee83a3595be9dbe61d430ad28eb9c4a1581607807
reqId: REQ-323
testPath: tests/b1/ac3-debt-statuses.test.mjs
---

Долг доказательств считает unverified, violated и просроченные deferred и исключает withdrawn, superseded, backlog и действующие отсрочки; на границе expiresAt число меняется ровно на одну отсрочку; must-требование агент отложить не может.
