---
id: TEST-052
kind: test
title: "Требование без названной проверки отклоняется до записи"
status: verified
revision: 5
createdAt: 2026-12-16T10:56:10.101Z
updatedAt: 2026-12-16T11:25:20.158Z
authorRole: tester
caseId: trebovanie-bez-nazvannoy-proverki-otklonyaetsya-do-zapisi
command: "node --test tests/b13/intake.test.mjs"
evidenceRefs: [mxq0m0rz-a86io-1:red:fail, mxq0m5gv-18w4m-1:green:pass, mxq1n5ww-rdf5c-1:green:pass]
frozenHash: bd64112af4e1d2f04767c0895050d65472d60f2a8918ec605802d7882163c33d
reqId: R-CHECK
testPath: tests/b13/intake.test.mjs
---

Требование создаётся хотя бы с одним критерием, называющим его проверку; требование без такого критерия отклоняется до записи и ничего не пишется. Критерий R-CHECK AC-1.
