---
id: TASK-111
kind: task
title: "Plan projection v2: items, criteria, coverage, tasks"
status: done
revision: 6
createdAt: 2026-12-11T14:26:55.897Z
updatedAt: 2026-12-11T14:39:38.648Z
boardId: task-mxj2xk0q-5wknwo
chore: true
choreReason: "The plan projection still reports schemaVersion 1 without plan items, and its requirement count says zero while the record holds sixteen, so the plan screen the owner's prototype asks for has no spine to draw."
nonScope: ["No panel change: the screen is a separate row", "No change to the analysis record or the case library"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["project-state suite 82/82 exit 0; panel suite 66/66 exit 0", "regeneration against the real record: 16 live requirements, counts.requirements 16 and drafts 16, one item carrying 16 requirements with 11 covered criteria, zero mismatches with the record", "one requirement row shows its three criteria each with the covering case and the accepted run, and its traced tasks with statuses", "two renders are byte-identical, and a second regeneration reports fresh", "the human views plan.md and plan.yaml keep their hashes"]
resultSummary: "The plan projection carries work again: sixteen live requirements counted from the record rather than zero, each with its criteria and the case and run that cover them, its traced tasks, and the draft flag the owner must clear."
role: BACKEND
scope: [plugins/project-state/lib/views.mjs]
---

Give the plan screen a spine: a generated plan view that carries items, requirements with their criteria and measured coverage, and the tasks executing them, with counters that agree with the record.
