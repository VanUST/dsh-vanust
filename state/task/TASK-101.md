---
id: TASK-101
kind: task
title: "Panel: confirm a draft requirement"
status: done
revision: 6
createdAt: 2026-12-11T13:28:40.716Z
updatedAt: 2026-12-11T14:06:38.034Z
boardId: task-mxj0uand-9gci4p
chore: true
choreReason: "Fourteen requirements sit as drafts whose basis only the owner can confirm, and the panel has no control to confirm one — the human-only action exists with no way for the human to reach it."
nonScope: ["No change to the analysis service rules", "No other screen, no styles beyond what the control needs"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 4646fb61-8e42-4ad4-847e-cdf9bdd58217
preset: backend
resultEvidence: ["panel suite 66/66; the observation shows the control only on a draft, the owner quote recorded, the chip gone, a refusal shown in place, an agent still refused"]
resultSummary: "The owner can confirm a draft requirement from the panel."
role: BACKEND
scope: [plugins/project-state-panel/src/requirements.mjs]
sessions:
  - sessionId: 4646fb61-8e42-4ad4-847e-cdf9bdd58217
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T13:28:20.248Z
---

Give the owner a way to confirm a draft requirement from the panel: a control on the draft row that submits the owner's confirmation through the service, clears the chip on success and shows the refusal sentence when the service says no.
