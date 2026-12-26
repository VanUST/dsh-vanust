---
id: TEST-301
kind: test
title: "Подготовка по preparationId и один causeId: общий сбой не даёт общего успеха"
status: verified
revision: 7
createdAt: 2026-12-19T08:32:32.842Z
updatedAt: 2026-12-22T10:08:10.046Z
authorRole: tester
caseId: podgotovka-po-preparationid-i-odin-causeid-obshchiy-sboy-ne
command: "node docs/cases/h05-verification/preparation.mjs"
evidenceRefs: [mxu5t8un-24m8i-1:red:fail, mxu5teka-ou6va-1:green:pass, mxu65lpv-ruiho-1:green:pass, mxu68ri9-luhsz-1:red:fail, mxu694wj-53hbb-1:green:pass, mxyjja7n-u18o2-1:green:pass]
frozenHash: dc7cc05704ac8801141784af1336ea2e99b5d21188a7f5628dd1a1ccc89162b1
reqId: R-H14
testPath: docs/cases/h05-verification/preparation.mjs
---

Совместимые кейсы делят подготовку по preparationId; сбой общей подготовки оставляет строки affected[] с runId:null и не даёт общего успеха; causeId появляется только при сбое и подготовки, и probe; на доске одно расследование на causeId, включая закрытую задачу (R-H14, R-H12).
