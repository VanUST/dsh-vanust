---
id: TEST-002
kind: test
title: "Agent patch of an owner field is refused by name; a human patch writes it"
status: verified
revision: 7
createdAt: 2026-12-10T14:54:31.846Z
updatedAt: 2026-12-16T09:01:12.677Z
authorRole: tester
caseId: agent-patch-of-an-owner-field-is-refused-by-name-a-human-pat
command: "node tests/w1/write-mask.mjs"
evidenceRefs: [mxhoj4ae-9j822-1:red:fail, mxhp82k4-y0yda-1:green:pass, mxhqthtl-jg8ql-1:green:pass, mxir651b-alwl4-1:green:pass, mxis1f8g-9tb39-1:green:pass, mxpwi2gj-we247-1:green:pass]
frozenHash: 02a04f4b86076c6e3bffaa6496c1fbca2fd87915f168624e6ba12fc03f2d964a
reqId: REQ-002
testPath: tests/w1/write-mask.mjs
---

R-WRITE / REQ-002: an agent-origin change may touch execution state only - requirement status, trace, proof runs and evidence; every other field of the record belongs to the owner (R-WRITE acceptance AC-1..AC-2, which the W1-T5 task numbers AC-4..AC-5).
