---
id: TEST-133
kind: test
title: "The plan tab opens on the live hierarchy, not a flat list"
status: verified
revision: 5
createdAt: 2026-11-29T12:43:01.582Z
updatedAt: 2026-11-29T12:55:27.356Z
authorRole: tester
caseId: the-plan-tab-opens-on-the-live-hierarchy-not-a-flat-list
command: "node docs/cases/drivers/panel-hierarchy-acceptance.mjs"
evidenceRefs: [mx1ty264-tyvxm-1:red:fail, mx1u0qrp-mlhcf-1:green:pass]
frozenHash: f4408a203acb4df4c4208c3369676de7dc076e74127979c3cf9ef46ca749a6c4
reqId: REQ-312
testPath: docs/cases/drivers/panel-hierarchy-acceptance.mjs
---

REQ-313: the panel opens on the live hierarchy: only unfinished work is shown by default, the finished rows sit behind a counter and open with one action, and an empty plan is named in words.
