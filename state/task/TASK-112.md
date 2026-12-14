---
id: TASK-112
kind: task
title: "Docs: the map belongs to the owner"
status: done
revision: 6
createdAt: 2026-12-11T14:28:44.907Z
updatedAt: 2026-12-14T07:54:13.020Z
boardId: task-mxj2zz2n-9cn28l
chore: true
choreReason: "Four documents and the audit's declared-task table still describe the old rule that the architect edits the map and writes files, which the profile no longer grants."
nonScope: ["No profile, no code, no audit table"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["check-documentation exit 0, check-glossary exit 0, policy-docs 6/6 exit 0", "the statements corrected in README, GUIDE and DEPLOYMENT now match the profile's allow rows: three read tools for the map, no map_edit or map_render in any preset, analysis writes by the architect, docs reads cases"]
resultSummary: "The three documents now state the owner's rule: the map is drawn by the owner alone, agents read and lint it, the architect writes the analysis record instead of files, and the docs role records no cases."
role: DOCS
scope: [docs/GUIDE.md]
---

Bring the three documents in line with the owner's rule: the design map is drawn by the owner alone, the architect reads and reports it, and the docs role records no cases.
