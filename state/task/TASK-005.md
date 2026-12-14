---
id: TASK-005
kind: task
title: "W1-T3 readiness: resolveImpacts without an owner action"
status: cancelled
revision: 9
createdAt: 2026-12-10T14:48:38.253Z
updatedAt: 2026-12-11T08:41:21.390Z
boardId: task-mxho9p57-t6jzbp
chore: true
choreReason: "The row's own acceptance is its measured probe (three red on HEAD, then green); its criteria are not the requirement's criteria, so a requirement-linked close would demand a case the record cannot map. The requirement's proof waits for its basis."
nonScope: ["No other plugin; no scripts/, no docs/", "Do not change the owner-basis mint or the field mask", "Do not add a new tool registration: this is a readiness rule inside the existing service"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-002
role: BACKEND
scope: [plugins/analysis/store.mjs]
steps: ["Read analysis_impact and resolveImpacts", "Decide the condition that permits an agent resolution: no owner-authored field changed", "Refuse an agent resolution when a requirement text or its criteria moved", "Run the plugin tests and quote exit codes"]
stepsDone: 0
---

W1-T3 (S4): readiness mechanics. After an impact reopens a record, the orchestrator may resolve the impact and return the record to ready only when no owner-authored field changed; a change to a requirement's text, criteria or basis still waits for the owner. Readiness must not become a second authoring door, and the resolved path must be visible in the revision history.
