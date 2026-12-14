---
id: TASK-069
kind: task
title: "W8-T1: the owner's panel verbs, including delete"
status: done
revision: 6
createdAt: 2026-12-11T10:07:59.449Z
updatedAt: 2026-12-11T10:19:35.254Z
boardId: task-mxitomcj-vuwk15
chore: true
choreReason: "PLAN.md W8-T1: the owner's delete writer exists but nothing calls it — the panel has no verb for it, so the capability is unreachable from where the owner works."
nonScope: ["No change to the delete writer itself", "No UI design work beyond the verbs; the dialogs are a following row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["panel command handler probe on a copy of the live record: requirement.remove with confirm → ok, rev 24, 15 requirements, R-AUTH gone, tombstone .removed.jsonl, three board rows cancelled, journal event requirement_removed:R-AUTH", "orphan report: the linked case is listed with marked false and the reason that the case adapter was not passed, so nothing under docs/cases was touched", "node --test plugins/analysis/test/*.test.mjs → 71 pass; node --test plugins/project-state-panel/test/*.test.mjs → 72 pass"]
resultSummary: "The owner's panel verb now deletes instead of archiving: requirement.remove routes through the delete writer with human origin, the board closes its rows, the record drops the row and its trace, the tombstone explains it, and orphaned cases are listed in the answer."
role: BACKEND
scope: [plugins/project-state-panel/index.mjs]
---

Give the owner a door: panel verbs for the edits and for deleting a requirement, each routed through the owning service with human origin and the three adapters, so the capability the writer provides is reachable and nothing writes another component's files.
