---
id: TASK-019
kind: task
title: "Merge W6: link the case and re-measure"
status: done
revision: 14
createdAt: 2026-12-10T17:12:05.680Z
updatedAt: 2026-12-11T09:11:29.686Z
boardId: task-mxhte78t-g2x3vg
chore: true
choreReason: "The row's deliverable is the case link plus its fresh measurement; the requirement's proof waits for its owner basis, and a requirement-linked close would be refused for that reason alone."
nonScope: ["No product edit, no driver edit", "Change nothing in the case but the linked task"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/one-acceptance-seat-carries-the-tester-s-and-the-critic-s-to.json]
---

Link the seat case to the row that implements it and re-measure it: update the case's linkedTaskId to task-mxhtn624-ra4euu, run the stored command through the case library on the current tree, and report the new run id, exit code, covered criteria and surface hash. Fix nothing.
