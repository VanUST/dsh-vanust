---
id: TEST-305
kind: test
title: "H05: полная приёмка подготовки, повтора по causeId и сценария с проверками"
status: verified
revision: 8
createdAt: 2026-12-19T08:36:19.373Z
updatedAt: 2026-12-22T11:13:38.480Z
authorRole: tester
caseId: h05-polnaya-priemka-podgotovki-povtora-po-causeid-i-stsenari
command: "node docs/cases/h05-verification/acceptance.mjs"
evidenceRefs: [mxu5xsad-0cbby-1:red:fail, mxu5xx26-dyu0o-1:green:pass, mxu65p1y-o45ly-1:green:pass, mxu68nfy-gbiey-1:red:fail, mxu6926y-033dh-1:green:pass, mxyjj6yb-3037n-1:green:pass, mxylvcj6-1l22l-1:green:pass]
frozenHash: cd4e7ef025caac0b82f1a4f3ade2d8eb2f0ffb00e8ab9c39eec48e0948e3eea9
reqId: R-H27
testPath: docs/cases/h05-verification/acceptance.mjs
---

H05 целиком: подготовка по preparationId и causeId с affected[] runId:null, одно расследование на доске включая закрытую задачу, повтор по causeId только открытых версий с новым полным набором для изменённой версии и точечным снятием checkId, сценарный кейс с промежуточными шагами и checks, разный класс проверки по риску и независимость исполнителя (R-H12, R-H13, R-H14, R-H27).
