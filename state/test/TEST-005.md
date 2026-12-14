---
id: TEST-005
kind: test
title: "The board renders the case library's refusal sentence for every code"
status: unverified
revision: 2
createdAt: 2026-12-10T15:31:28.793Z
updatedAt: 2026-12-10T15:32:38.083Z
authorRole: tester
caseId: the-board-renders-the-case-library-s-refusal-sentence-for-ev
command: "node tests/w2/refusal-prose.mjs"
evidenceRefs: [mxhpubyx-gxpoe-1:red:fail]
frozenHash: a78daa591f13e89bc77023d5ea624686c73f5f35220c3e6302a301d8a41e3b13
reqId: REQ-011
testPath: tests/w2/refusal-prose.mjs
---

W2-T0 standing check for W2-T5: one refusal sentence per code - the task board and the case library expose the same code set and the same sentences; the board reads the case library's map instead of keeping a second copy. This case is red on the current tree (the maps differ) and becomes green only after W2-T5.
