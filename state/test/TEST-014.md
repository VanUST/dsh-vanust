---
id: TEST-014
kind: test
title: "Intake draft keeps the owner quote and refuses without capability or acceptance"
status: verified
revision: 13
createdAt: 2026-12-14T14:51:44.751Z
updatedAt: 2026-12-16T09:38:50.907Z
authorRole: tester
caseId: intake-draft-keeps-the-owner-quote-and-refuses-without-capab
command: "node --test tests/b13/intake.test.mjs"
evidenceRefs: [mxne6d2p-uib5d-1:red:fail, mxne6kb7-y0ixz-1:green:pass, mxpwkmf7-b1k2a-1:green:pass, mxpwmwrv-dejzb-1:red:fail, mxpwnt2u-uz5sp-1:green:pass, mxpxe5yl-esssm-1:red:fail, mxpxhggw-1p3vy-1:green:pass, mxpxp215-o6i1j-1:red:fail, mxpxugnq-xib2o-1:green:pass]
frozenHash: 94af76dff8be243509c02a9b1a8d0c67c7c60ed7e21f64882546036a1bbaf9fd
reqId: R-INTAKE
testPath: tests/b13/intake.test.mjs
---

One owner message drafts a requirement with its verbatim quote; a draft without capability or acceptance is refused and writes nothing; confirmation keeps the quote (R-INTAKE, the wave's intake behaviour: M1 redirect, M2 plan-item proposal and owner-only fields, G1 derived consultation; the test also proves the owner fields stay verbatim).
