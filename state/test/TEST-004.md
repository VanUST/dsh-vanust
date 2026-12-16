---
id: TEST-004
kind: test
title: "A long brief drops the tail with a note and never a contract field"
status: verified
revision: 5
createdAt: 2026-12-10T15:31:21.355Z
updatedAt: 2026-12-16T09:01:11.492Z
authorRole: tester
caseId: a-long-brief-drops-the-tail-with-a-note-and-never-a-contract
command: "node tests/w2/brief-degradation.mjs"
evidenceRefs: [mxhpt8qc-a6829-1:green:pass, mxhptxzr-kskjp-1:red:fail, mxhpu41c-ma346-1:green:pass, mxpwi1gs-seed0-1:green:pass]
frozenHash: 95cc4fa10156157dbad29ebb9040783e706253afa25a31f6b2f822b826050dfa
reqId: REQ-010
testPath: tests/w2/brief-degradation.mjs
---

W2-T0 standing check for W2-T2: when a delegation brief does not fit, the explanatory tail is dropped with a named note and the task contract is never truncated; a contract that cannot fit is refused brief_too_long, not cut. Anchored to the task's REQ-010 (hygiene wave); the behaviour is the orchestrator's brief assembly.
