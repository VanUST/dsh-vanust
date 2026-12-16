---
id: TASK-103
kind: task
title: "Analysis: confirm a draft, keep the owner basis"
status: done
revision: 6
createdAt: 2026-12-11T13:40:36.666Z
updatedAt: 2026-12-14T09:37:25.501Z
boardId: task-mxj1a1t3-lphzui
chore: true
choreReason: "Three defects in the analysis service make a draft requirement impossible to confirm: the intake command is unreachable through its route, confirm refuses a proposal basis, and a rewrite turns an owner basis back into a proposal. Removing analysis_upsert from the orchestrator also left the record unwritable in a delegated flow."
nonScope: ["No panel change (the panel workaround stands until this lands)", "No change to the intake form or to the other analysis rules"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["driver before the change: a proposal cannot be confirmed (authority_required), an owner basis reverts to proposal on rewrite, the intake route is refused, a delegated architect gets no write tool", "after: confirm with human origin records the owner quote as the basis, a rewrite keeps it, the intake route reaches the service, and a delegated architect child writes the record", "analysis suite 71/71 exit 0"]
resultSummary: "The analysis record is writable and confirmable again: a draft confirms with the owner's quote as its basis, the basis survives a rewrite, the intake route reaches the service, and a delegated architect can write."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

Make the analysis record writable and confirmable again: the intake route reaches the service, a human-origin confirmation records the owner's quote as the basis, a rewrite leaves that basis intact, and the owning preset can write from a delegated session.
