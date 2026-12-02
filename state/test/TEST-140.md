---
id: TEST-140
kind: test
title: "Surface lint names both defect classes and the shipped profile is clean"
status: verified
revision: 4
createdAt: 2026-12-01T20:14:44.159Z
updatedAt: 2026-12-01T20:14:59.628Z
authorRole: tester
caseId: surface-lint-names-both-defect-classes-and-the-shipped-profi
command: "node docs/cases/drivers/surface-lint-acceptance.mjs"
evidenceRefs: [mx54ynb5-zrb2s-1:red:fail, mx54yptl-55jtc-1:red:fail, mx54yru3-nt89b-1:green:pass]
frozenHash: fbf72da539421ff6a307b4a7e4f99e197170ded2a46a4e6d424cebc1b3ea68bc
reqId: REQ-322
testPath: docs/cases/drivers/surface-lint-acceptance.mjs
---

The role-surface lint reports (A) a tool a preset persona promises that the preset's allow list does not grant and (B) a kit tool registered globally that no allow list names, and exits 0 on the profile this tree ships; a profile it cannot read exits 2 with a written reason (REQ-322 FR1, REQ-325 NFR1).
