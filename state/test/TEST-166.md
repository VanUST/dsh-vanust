---
id: TEST-166
kind: test
title: "Кооперативный путь вытеснения идёт через существующий шов"
status: verified
revision: 4
createdAt: 2026-12-03T19:02:14.145Z
updatedAt: 2026-12-09T11:09:54.462Z
authorRole: tester
caseId: kooperativnyy-put-vytesneniya-idet-cherez-sushchestvuyushchi
command: "node docs/cases/drivers/t-live-b6.mjs"
evidenceRefs: [mx7x94j6-linyn-1:red:fail, mx7x96bo-xe0oj-1:green:pass, mxg10lqi-hglw4-1:green:pass]
frozenHash: a5c7f0fee460f4725f4e43b398be1bf67c715f4c5f2f126bc0589e6ab4b0e9ee
reqId: W-1
testPath: docs/cases/drivers/t-live-b6.mjs
---

B6 AC-3: если в харнессе нет паузы, используется кооперативный путь через harness-seam; обхода шва нет.
