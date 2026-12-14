---
id: TASK-035
kind: task
title: "E-W4b: classPreview before delegating"
status: done
revision: 6
createdAt: 2026-12-11T08:54:32.964Z
updatedAt: 2026-12-11T08:57:06.299Z
boardId: task-mxir27a3-eszknz
chore: true
choreReason: "OWNER-ADDENDUM E-W4: the agent still has to try a delegation to learn the computed class; classPreview returns the class and its reason before anything starts."
nonScope: ["No change to the class rule", "No new registered tool (a profile row would be needed); the preview rides on the existing argument set", "No docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe through the real delegate_task: four previews returned class L0/L1/L2/L2 with drivers and requires, and created 0 tasks, 0 children, 0 board writes; a following normal delegation created 1 task and 1 child", "preview with a declared lighter class reports wouldRefuse true and accepted L2", "node --test plugins/orchestrator/test/*.test.mjs → 112 tests, 109 pass, the same 3 known reds"]
resultSummary: "delegate_task with classPreview returns the computed class, the scope entries that drove it, what the call would require and which class to declare, without creating a task, a child or a board write; the normal path after a preview still starts a child."
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs]
---

Let a caller learn the computed class before delegating: classPreview on delegate_task returns the class, the paths that drove it and what the call would need, and creates nothing. Prove with a probe (no task on the board, no child started) and keep the suite at its known state.
