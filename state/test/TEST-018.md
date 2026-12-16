---
id: TEST-018
kind: test
title: "Every authored tracked source file is at or under 500 lines"
status: verified
revision: 9
createdAt: 2026-12-14T14:56:35.913Z
updatedAt: 2026-12-16T09:38:59.168Z
authorRole: tester
caseId: every-authored-tracked-source-file-is-at-or-under-500-lines
command: "node --test tests/acceptance-nav-source-size.test.mjs"
evidenceRefs: [mxnecrgw-2wiwu-1:red:fail, mxnedd1y-5u6po-1:green:pass, mxpwj11h-u9keb-1:green:pass, mxpxem0k-07xne-1:red:fail, mxpxhmt5-qutwj-1:green:pass, mxpxpall-mxtyh-1:red:fail, mxpxun3g-ce9dz-1:green:pass]
frozenHash: e9626be8131c33d0f804cee88a1bb8945ab18473027702019d0b2b5b8ad1a81b
reqId: R-NAV
testPath: tests/acceptance-nav-source-size.test.mjs
---

A maintainer can open any source file in the kit and read it in one sitting: every authored tracked source file under plugins, scripts and tests is at most 500 lines, with generated bundles excepted (R-NAV AC-1; also R-NAV3 AC-1).
