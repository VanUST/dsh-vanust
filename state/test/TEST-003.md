---
id: TEST-003
kind: test
title: "Design-map five tools registered for orchestrator and architect only"
status: verified
revision: 5
createdAt: 2026-12-10T15:31:14.059Z
updatedAt: 2026-12-10T15:32:24.109Z
authorRole: tester
caseId: design-map-five-tools-registered-for-orchestrator-and-archit
command: "node tests/w2/designmap-roster.mjs"
evidenceRefs: [mxhpt00v-x0azt-1:green:pass, mxhptoum-3r9mu-1:red:fail, mxhptuya-naw4o-1:red:fail, mxhpu0fz-qaglz-1:green:pass]
frozenHash: 2a6b35c5cf71361796dcca80062d544b74c0ff59f361d45c540a7287cffb17c0
reqId: REQ-009
testPath: tests/w2/designmap-roster.mjs
---

W2-T0 standing check for W2-T1: the design-map family's five tools (map_list, map_read, map_lint, map_edit, map_render) are registered for the orchestrator and architect rosters and only there, so deleting the dead designmap entry keeps the family mounted. (Task reqIds name REQ-010; the behaviour itself is the per-preset roster R-HOST / REQ-009.)
