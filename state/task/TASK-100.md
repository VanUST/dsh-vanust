---
id: TASK-100
kind: task
title: "Orchestrator: give the role-owned tools back"
status: done
revision: 6
createdAt: 2026-12-11T13:27:58.100Z
updatedAt: 2026-12-11T14:06:37.990Z
boardId: task-mxj0tt2g-5rcm62
chore: true
choreReason: "CHANGE ORDER 1: the orchestrator keeps tools whose owners are roles (analysis writes, case recording, design map, presentations), so the orchestration seat can do work that its own policy says belongs to a specialist."
nonScope: ["No code change in the orchestrator plugin", "No change to a role that owns one of these tools"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 1f13407b-eb9d-418d-844f-16a81dbf05ee
preset: backend
resultEvidence: ["audit-preset-composition: 52 → 47, exactly the five named tools removed; rosters and role-table checks green"]
resultSummary: "The orchestrator gave the five role-owned tools back."
role: BACKEND
scope: [profile/cordis.patch.yml]
sessions:
  - sessionId: 1f13407b-eb9d-418d-844f-16a81dbf05ee
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T13:00:12.417Z
---

Take the five role-owned tools off the orchestrator's preset so the seat cannot write analysis, record cases, edit the map or publish presentations, while every owning role keeps them and the delegation tools stay untouched.
