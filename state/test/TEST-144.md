---
id: TEST-144
kind: test
title: "The evidence debt is counted once and the L1/L2 debt gate refuses over the threshold"
status: verified
revision: 4
createdAt: 2026-12-02T11:17:31.255Z
updatedAt: 2026-12-02T11:17:49.581Z
authorRole: tester
caseId: the-evidence-debt-is-counted-once-and-the-l1-l2-debt-gate-re
command: "node docs/cases/drivers/debt-gate-acceptance.mjs"
evidenceRefs: [mx617mtm-uydkv-1:red:fail, mx617qgw-r64qn-1:red:fail, mx617tsk-niuwg-1:green:pass]
frozenHash: 218a04690ca06d2e2da701d6afd637c919b8213b517c9544389689f2c6d74b01
reqId: REQ-332
testPath: docs/cases/drivers/debt-gate-acceptance.mjs
---

The Analysis Record is the one owner of the unproven-requirement count: the analysis service answers count/threshold/items oldest first, delegate_task refuses a new L1/L2 task over the threshold with debt_limit naming the three oldest and the two ways out, TESTER/CRITIC/read-only presets and an attach pass, the owner debtWaiver is written to the state journal, and state/views/index.json, snapshot.md and the state-feed delta carry the same count (REQ-331 FR1, REQ-332 FR2; CT-DEBT and ARCH-DEBT-1).
