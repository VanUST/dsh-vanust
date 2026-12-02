---
id: TEST-145
kind: test
title: "An interrupted task resumes its recorded session while a role busy with another task forks"
status: verified
revision: 4
createdAt: 2026-12-02T12:32:58.903Z
updatedAt: 2026-12-02T12:33:14.279Z
authorRole: tester
caseId: an-interrupted-task-resumes-its-recorded-session-while-a-rol
command: "node docs/cases/drivers/session-reuse-acceptance.mjs"
evidenceRefs: [mx63wkox-903os-1:red:fail, mx63woxw-wmxh2-1:red:fail, mx63wsyt-fxzcl-1:green:pass]
frozenHash: af46d25cf8142407395eb333e7d0c8319596ce6f3696b494579d1e6f5ee3ea9e
reqId: REQ-340
testPath: docs/cases/drivers/session-reuse-acceptance.mjs
---

An interrupted task continues in the specialist session it was already running in instead of getting a new child: an active role row whose currentTaskId is the delegated task is free for that task and the brief reaches the recorded child, while an active row working another task keeps its socket and the delegation forks a new child (REQ-340 FR1; DEC-OWNER-REUSE and CT-SESSION-REUSE, from the owner's words in the analysis record's requestedSolution).
