---
id: TEST-009
kind: test
title: "One acceptance seat: no critic preset, CRITIC lands on tester, playbooks gate green"
status: verified
revision: 9
createdAt: 2026-12-14T08:56:36.261Z
updatedAt: 2026-12-16T09:39:34.132Z
authorRole: tester
caseId: one-acceptance-seat-no-critic-preset-critic-lands-on-tester
command: "node --test tests/acceptance-seat.test.mjs"
evidenceRefs: [mxn1gxlf-tvnou-1:red:fail, mxn1gzeb-cwrdu-1:green:pass, mxpwjba6-yvtap-1:green:pass, mxpxfrfm-qv7w5-1:red:fail, mxpxidmz-i38ui-1:green:pass, mxpxrhuk-wmoay-1:red:fail, mxpxvdx4-j11g4-1:green:pass]
frozenHash: febfa15a8d2671a68f795a1e1f2bf80f336880d297a9c41c9317da663ba0edd7
reqId: REQ-016
testPath: tests/acceptance-seat.test.mjs
---

The specialist catalog offers one acceptance seat: the tester's tools and the critic's tools in one preset, and no critic preset exists (R-SEAT AC-1). The prompt-layer tree must pass the kit's own playbooks gate, and the backend seat is not granted case_record or case_update.
