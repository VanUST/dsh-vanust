---
id: TASK-205
kind: task
title: "Orchestrator chooses any model for a preset on delegation (R-MODEL)"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:37:32.836Z
updatedAt: 2026-12-14T12:45:12.369Z
acceptance:
  - text: "`delegate_task` accepts any explicit provider/model for any preset — the fixed-list gate, the 'only when the default route is throttled' condition and the highspeed refusal no longer refuse an explicit route; omitted provider/model falls back to the preset's own role route exactly as before"
    done: false
  - text: "the child session actually starts on the named route (proved by a delegation with an explicit non-default route or by the resolved route recorded in the task/child), and an omitted route resolves to the role rule"
    done: false
  - text: "the tool schema descriptions and the orchestrator policy text state the new rule (any route may be named; default is the preset's route); the old restriction text is gone from the policy owner and from tests that asserted it, with the assertion's meaning updated"
    done: false
  - text: "the orchestrator suite passes (114/115 with the known fixture red) and packaging is 25/25 after repacking; quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxn9cbmu-wta3ki
nonScope: ["no harness seam change, no other plugin", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 482a658a-33c2-4ada-95d6-872ce4f9d25a
preset: backend
reqIds: [R-MODEL]
role: BACKEND
scope: [plugins/orchestrator/lib/, plugins/orchestrator/test/, plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/package.json]
sessions:
  - sessionId: 482a658a-33c2-4ada-95d6-872ce4f9d25a
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:37:25.407Z
---

Implement the owner's decision: the orchestrator may choose any model/provider for a preset (role) on delegation. In the orchestrator's route owner change `delegate_task` so an explicit `provider`/`model` is accepted for any preset — the fixed pipeline list, the 'default route throttled' condition and the highspeed refusal no longer block an explicit route; when omitted, the preset's own role route is used exactly as today. Update the tool schema descriptions and the policy text to state the new rule, update the tests that asserted the old restriction (keeping their meaning), then run the orchestrator suite and prove packaging 25/25 after repacking. Short report.
