---
id: TEST-022
kind: test
title: "The file-size gate measures every authored source under plugins, scripts and tests"
status: verified
revision: 14
createdAt: 2026-12-14T14:57:10.046Z
updatedAt: 2026-12-16T09:39:01.916Z
authorRole: tester
caseId: the-file-size-gate-measures-every-authored-source-under-plug
command: "node --test tests/acceptance-nav-gate-scope.test.mjs"
evidenceRefs: [mxnect72-5v3op-1:red:fail, mxnedeq6-ecboz-1:green:pass, mxnf5ets-dyb1c-1:green:pass, mxnf5m70-ebgt2-1:red:fail, mxnf5r1e-ldhxx-1:green:pass, mxpwjwm3-0ii4a-1:green:pass, mxpxf6k9-cqrsb-1:red:fail, mxpxhu09-ihni3-1:green:pass, mxpxpcv9-gc5i0-1:red:fail, mxpxup55-8qxk3-1:green:pass]
frozenHash: 48b3b638e1c0c1da740f9ec3aade90ec6e9472434de0dc2f0cd133f2cf36cffd
reqId: R-NAV3
testPath: tests/acceptance-nav-gate-scope.test.mjs
---

The file-size check in make verify covers tracked sources under plugins, scripts and tests, not only product sources, and exits 0 when every file is at or under 500 lines (R-NAV3 AC-1/AC-2).
