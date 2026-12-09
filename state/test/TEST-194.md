---
id: TEST-194
kind: test
title: "Внутренняя поверхность отклоняется при записи кейса"
status: verified
revision: 8
createdAt: 2026-12-03T20:25:59.993Z
updatedAt: 2026-12-09T11:22:29.062Z
authorRole: tester
caseId: vnutrennyaya-poverkhnost-otklonyaetsya-pri-zapisi-keysa
command: "node docs/cases/drivers/t-live-w3.mjs"
evidenceRefs: [mx808q6b-iwfh7-1:red:fail, mx808sex-t7cq8-1:green:pass, mxg1231y-x33z8-1:green:fail, mxg1d3cs-9pahe-1:green:pass, mxg1fxno-fm6z9-1:red:fail, mxg1grs6-mslr7-1:green:pass]
frozenHash: 5371275ef68f956f46e2b1d1745ea2e2a98ffdee144918db340dd008a3795e7b
reqId: W-3
testPath: docs/cases/drivers/t-live-w3.mjs
---

W3 AC-1: внутренняя поверхность (plugins/*/lib|test|bin/*, корневые schema/store/mirror/client.js, docs/cases/runs/*) — отказ surface_internal при записи, файл кейса не создаётся.
