---
id: TEST-008
kind: test
title: "The migration's roster computation matches the pre-migration one"
status: verified
revision: 8
createdAt: 2026-12-11T13:17:50.736Z
updatedAt: 2026-12-11T13:20:55.587Z
authorRole: tester
caseId: every-preset-keeps-its-pre-migration-tool-roster
command: "node tests/w5/rosters.mjs"
evidenceRefs: [mxj0gzse-uf9a0-1:red:fail, mxj0h23n-kg0td-1:green:fail, mxj0kqxw-fqaz7-1:red:fail, mxj0kt2k-xriyf-1:green:pass]
frozenHash: 05037e8ae4c16c8a1b6efc1d75e25a6eff056da85daf0f57fbf666b9c0c56960
reqId: REQ-009
testPath: tests/w5/rosters.mjs
---

R-HOST / REQ-009: host-side seat resolution, preset gating and tool-surface helpers live in one library that plugin authors consume; per-preset tool rosters are byte-identical before and after the migration (AC-2). This case compares the roster COMPUTATION on the same profile, not the profile files.
