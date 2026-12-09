---
id: TEST-162
kind: test
title: "Полоса держит два incident и один blocker, incident не в работе"
status: verified
revision: 5
createdAt: 2026-12-03T18:29:20.362Z
updatedAt: 2026-12-09T11:09:58.792Z
authorRole: tester
caseId: polosa-derzhit-dva-incident-i-odin-blocker-incident-ne-v-rab
command: "node docs/cases/drivers/t-live-b5.mjs"
evidenceRefs: [mx7w2wta-84nsr-1:red:fail, mx7w2ynl-hmkux-1:green:pass, mx7wr091-sljin-1:green:pass, mxg10oyt-khyzu-1:green:pass]
frozenHash: 8cc0328b5daea494d4c36156f1cd092ddc309ac008c0e43b6e71310c12634fda
reqId: W-1
testPath: docs/cases/drivers/t-live-b5.mjs
---

B5 AC-3: incident проходит мимо board_limit при превышении потолка, improvement — нет; одновременно не больше двух incident, один из них blocker.
