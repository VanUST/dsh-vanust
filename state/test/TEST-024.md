---
id: TEST-024
kind: test
title: "One case_verify stores a requirement verdict per requirement, stamped by the harness"
status: verified
revision: 9
createdAt: 2026-12-14T15:52:47.777Z
updatedAt: 2026-12-16T09:39:28.385Z
authorRole: tester
caseId: one-case-verify-stores-a-requirement-verdict-per-requirement
command: "node --test plugins/test-cases/test/requirement-verdict.test.mjs"
evidenceRefs: [mxngbs78-tn112-1:red:fail, mxngbwjx-ltvpc-1:green:pass, mxpwjg0c-1cgon-1:green:pass, mxpxfnca-9v4ho-1:red:fail, mxpxi9ps-sc5po-1:green:pass, mxpxpyhk-z4odu-1:red:fail, mxpxv9n9-h5ipz-1:green:pass]
frozenHash: 75765cfac9f24b482b167ca001c36ce2828d32d8e05bb69e41ec9df21f85606e
reqId: REQ-008
testPath: plugins/test-cases/test/requirement-verdict.test.mjs
---

case_verify on the observation record stores a critic verdict per requirement (analysisRecord, requirementId, taskId, caseId, runId), stamped by the harness, so the verdict the close gate reads is the one the critic wrote (R-CLOSE AC-1).
