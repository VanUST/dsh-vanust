---
id: TEST-146
kind: test
title: "A stale role row stops counting as busy when its child died without an ending event"
status: verified
revision: 4
createdAt: 2026-12-02T12:36:22.467Z
updatedAt: 2026-12-02T12:42:21.852Z
authorRole: backend
caseId: a-stale-role-row-stops-counting-as-busy-when-its-child-died
command: "node --test plugins/taskboard/test/stale-role-row.test.mjs"
evidenceRefs: [mx641la7-2rk34-1:red:fail, mx641p37-1p4lu-1:green:pass, mx648jkm-j91hs-1:green:pass]
frozenHash: a30b6e9578adfce86408e922bc874acc04358de2f2f47c8215ce4b94b92a9f1c
reqId: REQ-341
testPath: plugins/taskboard/test/stale-role-row.test.mjs
---

A stale role row is compared with live state: a child that died without an ending event (a restart killed it, no subagent/end ever arrived) must not count as a working child. At board load or on a delegation the row is released - status sleeping, currentTaskId null - while the recorded sessionId stays, so the same task can still continue that session; a row whose child the runtime runs stays active, and a composition without the runtime settles nothing.
