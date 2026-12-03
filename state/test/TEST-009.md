---
id: TEST-009
kind: test
title: "running build drift: the server records what it loaded and the projection reports the difference"
status: verified
revision: 26
createdAt: 2026-12-02T17:03:05.518Z
updatedAt: 2026-12-02T20:00:56.605Z
authorRole: backend
caseId: running-build-drift-the-server-records-what-it-loaded-and-th
command: "node --test tests/b2/drift.test.mjs"
evidenceRefs: [mx6dkad7-p5sig-1:red:fail, mx6dw1ir-5u9zz-1:green:pass, mx6dxld7-ushho-1:red:fail, mx6dxllr-jlkg5-1:green:pass, mx6dzbua-m8v1c-1:green:pass, mx6e096w-3zwhy-1:green:pass, mx6gyxek-7v6ct-1:red:fail, mx6gz0u0-z7m2g-1:green:pass, mx6h01sx-2sc8j-1:green:pass, mx6hy7ze-xn2ep-1:red:fail, mx6hyagl-hu9p5-1:green:pass, mx6i0i66-gutgb-1:red:fail, mx6i0klq-0097d-1:green:pass, mx6j5cws-2m2v7-1:red:fail, mx6j5esp-y0lds-1:green:pass, mx6jwjyb-u9xzg-1:green:pass]
frozenHash: 7d2eb956278baeab83227a02a43faccd62c24efbad9abd5d80f37778fbe6a465
reqId: REQ-003
testPath: tests/b2/drift.test.mjs
---

The owner sees which build the running server loaded and how far the installation has drifted; the panel reads one ready value and an unmeasured comparison is unknown, not zero.
