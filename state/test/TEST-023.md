---
id: TEST-023
kind: test
title: "A requirement cannot close without a critic verdict naming it"
status: verified
revision: 13
createdAt: 2026-12-14T15:52:46.908Z
updatedAt: 2026-12-16T09:39:26.973Z
authorRole: tester
caseId: a-requirement-cannot-close-without-a-critic-verdict-naming-i
command: "node --test plugins/analysis/test/r-close.test.mjs"
evidenceRefs: [mxngbrdi-0vsc1-1:red:fail, mxngbvos-qxu0o-1:green:pass, mxpwkkey-dmeom-1:green:pass, mxpwmtga-ma0q9-1:red:fail, mxpwnisz-agk5g-1:green:pass, mxpxfmbf-s5emt-1:red:fail, mxpxi8qz-kv09z-1:green:pass, mxpxpw4b-7vqz3-1:red:fail, mxpxv8j7-q6ay3-1:green:pass]
frozenHash: 66524dee2b9e42e001c8d1f8d928253e3e975c2a493ee5b2dd2203a06eaca357
reqId: REQ-008
testPath: plugins/analysis/test/r-close.test.mjs
---

A requirement closes only on an accepted case run and a critic verdict naming it: closing and direct confirmation without a verdict are refused with verdict_required, a neighbour requirement's verdict does not count, and an objection returns the requirement to work instead of proving it (R-CLOSE AC-1; the same driver file also proves the completion half recorded under AC-2).
