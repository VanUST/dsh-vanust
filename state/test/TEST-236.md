---
id: TEST-236
kind: test
title: "A workspace with no projections gets them when the panel opens"
status: unverified
revision: 1
createdAt: 2026-12-07T11:06:39.135Z
updatedAt: 2026-12-07T11:06:39.135Z
authorRole: ux
caseId: a-workspace-with-no-projections-gets-them-when-the-panel-ope
command: ""
evidenceRefs: []
frozenHash: d1307690efa00f11bf5de821635b214a3bab77579bc2f1f38789e116d471a2bf
reqId: REQ-343
testPath: ""
---

A project other than the kit keeps its own ledger: opening the panel there generates the projections in THAT project (the core writes them, the panel only asks) instead of rewriting the kit's, and the launcher's project root stays the answer for a launch only (REQ-343).
