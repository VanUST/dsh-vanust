---
id: TASK-104
kind: task
title: "Close gate: a draft is not an owner requirement"
status: done
revision: 7
createdAt: 2026-12-11T13:49:46.908Z
updatedAt: 2026-12-11T14:06:56.134Z
boardId: task-mxj1lv67-zz0yn6
chore: true
choreReason: "The close gate treats a draft requirement as if it were the owner's: it refuses to close the last task for a requirement that can never be proven while it is a draft, which traps finished work on the board."
nonScope: ["No change to the requirement text, criteria or basis", "No change to the deferral rules"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["before: a draft-traced task is refused; after: it passes while a confirmed unproven requirement still refuses its last task; analysis suite 71/71"]
resultSummary: "A draft requirement no longer traps finished work."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Stop a draft requirement from trapping finished work: the close gate must let a task go when the only requirements it serves are drafts, while a confirmed but unproven requirement still blocks its last task.
