---
id: TEST-141
kind: test
title: "research-first lets the declared directories through and refuses a new code file"
status: verified
revision: 4
createdAt: 2026-12-01T20:14:49.960Z
updatedAt: 2026-12-01T20:15:07.693Z
authorRole: tester
caseId: research-first-lets-the-declared-directories-through-and-ref
command: "node docs/cases/drivers/allowpaths-acceptance.mjs"
evidenceRefs: [mx54yu0m-nrb09-1:red:fail, mx54ywh2-jhq78-1:red:fail, mx54yy9u-9hfj5-1:green:pass]
frozenHash: d8ebf2c2cf2b311140b1bb2ce470f5812bc0f86860756bbdcc16bcadb4a3ec55
reqId: REQ-323
testPath: docs/cases/drivers/allowpaths-acceptance.mjs
---

The research-first profile row declares docs/, reports/ and .dsh/ as relative allowPaths prefixes, so a new file under any of them passes without a lookup while a new code file outside them is still refused (REQ-323 FR2).
