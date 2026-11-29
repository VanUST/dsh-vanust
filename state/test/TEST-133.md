---
id: TEST-133
kind: test
title: "The plan tab opens on the live hierarchy, not a flat list"
status: verified
revision: 3
createdAt: 2026-11-29T12:43:01.582Z
updatedAt: 2026-11-29T12:45:38.786Z
authorRole: tester
caseId: the-plan-tab-opens-on-the-live-hierarchy-not-a-flat-list
command: "node docs/cases/drivers/panel-hierarchy-acceptance.mjs"
evidenceRefs: [mx1ty264-tyvxm-1:red:fail, mx1u0qrp-mlhcf-1:green:pass]
frozenHash: 340bc64a7b360073dc67fe8da7bbf8ab3285fa59a48048eff10cb03dd9893a11
reqId: REQ-313
testPath: docs/cases/drivers/panel-hierarchy-acceptance.mjs
---

REQ-313: the panel opens on the live hierarchy: only unfinished work is shown by default, the finished rows sit behind a counter and open with one action, and an empty plan is named in words.
