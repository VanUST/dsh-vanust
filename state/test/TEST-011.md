---
id: TEST-011
kind: test
title: "500-line ceiling gate holds with a ratchet over plugins, scripts and tests"
status: verified
revision: 14
createdAt: 2026-12-14T14:50:26.979Z
updatedAt: 2026-12-16T09:39:06.560Z
authorRole: tester
caseId: 500-line-ceiling-gate-holds-with-a-ratchet-over-plugins-scri
command: "node --test tests/acceptance-file-size.test.mjs"
evidenceRefs: [mxne5u23-rhcnv-1:red:fail, mxne6hev-r8vnk-1:green:pass, mxnf5dtv-rf2o6-1:green:pass, mxnf5l5r-did9k-1:red:fail, mxnf5pg3-o4ol6-1:green:pass, mxpwi00f-bg7dd-1:green:pass, mxpxf806-ezgam-1:red:fail, mxpxhvc2-louiy-1:green:pass, mxpxpe5d-0wv0q-1:red:fail, mxpxuspb-yvdlp-1:green:pass]
frozenHash: f47c62dd482b1750e87ecc8e0e7dd66040f40e78389170a536a5c0aa79d212f8
reqId: R-NAV4
testPath: tests/acceptance-file-size.test.mjs
---

The kit's tracked source files stay at or under 500 lines, and a check in make verify fails when one grows past the ceiling, with a frozen baseline ratchet (R-NAV4 AC-1/AC-2; also R-NAV3 AC-1/AC-2 and R-NAV AC-1).
