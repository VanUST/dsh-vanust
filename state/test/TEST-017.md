---
id: TEST-017
kind: test
title: "Plan parser fills architecture, data, contracts, invariants and names absent fields"
status: verified
revision: 10
createdAt: 2026-12-14T14:56:35.298Z
updatedAt: 2026-12-16T09:39:07.996Z
authorRole: tester
caseId: plan-parser-fills-architecture-data-contracts-invariants-and
command: "node scripts/plan-parse-proof.mjs"
evidenceRefs: [mxnecqql-pihg7-1:red:fail, mxnecw8k-w4mdp-1:green:pass, mxpwjnvd-k5oe5-1:green:pass, mxpxf93e-ojerj-1:red:fail, mxpxhwg8-ce1z9-1:green:pass, mxpxpfx4-4mhyu-1:red:fail, mxpxuu0n-xccl6-1:green:pass]
frozenHash: de7c464dc1706e27f6c7b836673bad0dfd32f2e3cbfe146ea95c18df1318f6b4
reqId: R-PLAN
testPath: scripts/plan-parse-proof.mjs
---

The plan parser carries the SPEC fields architecture, data, contracts and invariants from the plan headings with verbatim quotes, carries each item's declared procedure fields, names undeclared fields in absentFields and absent sections in gaps, and parses the same document byte-identically. (Closest requirement in the record: R-PLAN; the record's R-PLAN text is the plan projection, not the parser — drift noted.)
