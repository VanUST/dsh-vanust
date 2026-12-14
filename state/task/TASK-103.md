---
id: TASK-103
kind: task
title: "Analysis: confirm a draft, keep the owner basis"
status: review
revision: 5
createdAt: 2026-12-11T13:40:36.666Z
updatedAt: 2026-12-11T13:49:57.808Z
boardId: task-mxj1a1t3-lphzui
chore: true
choreReason: "Three defects in the analysis service make a draft requirement impossible to confirm: the intake command is unreachable through its route, confirm refuses a proposal basis, and a rewrite turns an owner basis back into a proposal. Removing analysis_upsert from the orchestrator also left the record unwritable in a delegated flow."
nonScope: ["No panel change (the panel workaround stands until this lands)", "No change to the intake form or to the other analysis rules"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

Make the analysis record writable and confirmable again: the intake route reaches the service, a human-origin confirmation records the owner's quote as the basis, a rewrite leaves that basis intact, and the owning preset can write from a delegated session.
