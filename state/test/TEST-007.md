---
id: TEST-007
kind: test
title: "One host adapter and unchanged rosters, measured in one run"
status: verified
revision: 16
createdAt: 2026-12-11T12:57:24.268Z
updatedAt: 2026-12-16T09:39:37.103Z
authorRole: tester
caseId: one-host-adapter-defines-the-four-decisions-and-twelve-plugi
command: "node tests/w5/host-adapter.mjs"
evidenceRefs: [mxizqx18-5dppr-1:red:fail, mxizr7tl-v1pwi-1:green:pass, mxizss6n-2qlhi-1:green:pass, mxj0cn98-lflwj-1:green:pass, mxj0nezx-mrdng-1:red:fail, mxj0nhhi-7jzwu-1:green:pass, mxpwjhws-hm7sb-1:green:pass, mxpxft0j-ttaun-1:red:fail, mxpxiet2-4ohbm-1:green:pass, mxpxuehd-hm7qc-1:red:fail, mxpxvfbi-869aw-1:green:pass]
frozenHash: 73239e51a71f1cd29f587b872c2cd152104b9c56965001c59acdd7c5b75cb99a
reqId: REQ-009
testPath: tests/w5/host-adapter.mjs
---

R-HOST / REQ-009: host-side seat resolution, preset gating and tool-surface helpers live in one library that plugin authors consume; each historical seat-resolution variant appears in exactly one implementation (AC-1) and per-preset tool rosters are unchanged by the migration (AC-2).
