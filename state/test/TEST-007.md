---
id: TEST-007
kind: test
title: "Писатель после обрыва владельца замка пишет сразу, а не через 10 секунд"
status: verified
revision: 4
createdAt: 2026-12-02T16:53:22.816Z
updatedAt: 2026-12-02T19:17:36.008Z
authorRole: tester
caseId: pisatel-posle-obryva-vladeltsa-zamka-pishet-srazu-a-ne-chere
command: "node --test tests/b4/ac3-lock-after-crash.test.mjs"
evidenceRefs: [mx6d7tnq-9gy9n-1:red:fail, mx6ecexc-sb6b4-1:green:pass, mx6ictki-hzq4z-1:green:pass]
frozenHash: 6bbd228ae5ede9de4342396163fa7b0077c30401b75f53eca844c82cb25f7dde
reqId: REQ-004
testPath: tests/b4/ac3-lock-after-crash.test.mjs
---

После обрыва процесса замок не блокирует нового писателя на 10 секунд: он освобождается или забирается сразу по признаку мёртвого владельца.
