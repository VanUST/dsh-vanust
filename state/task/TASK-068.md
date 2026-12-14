---
id: TASK-068
kind: task
title: "W8-T2: a real delete with a tombstone"
status: done
revision: 6
createdAt: 2026-12-11T10:05:30.252Z
updatedAt: 2026-12-11T10:08:27.419Z
boardId: task-mxitlg7d-v5m2tj
chore: true
choreReason: "PLAN.md W8-T2: the owner can create a requirement but cannot delete one, so a mistaken row lives forever and every component that refers to it keeps referring."
nonScope: ["No UI, no docs", "No deletion of anything in this row's proof: the probe runs on a copy"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["copy of the live record (rev 23, 16 requirements): delete R-SEAT → ok, rev 24, requirement and trace row gone, tombstone written to docs/analysis/.removed.jsonl, history action delete-requirement, three board rows closed first through the adapter", "second delete → requirement_not_found; without the board door → board_door_required naming the three tasks and nothing written", "orphan probe: an active linked case is not destroyed — orphanedCases lists it and CASE_NOT_REMOVABLE explains why", "read after the delete returns the record at rev 24 with 15 requirements; node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail"]
resultSummary: "Deleting a requirement is real: the record removes the row and its trace, closes the board rows first through the board's own door, lists the cases it orphans instead of destroying them, writes a tombstone in the existing removed-format and leaves the record readable at the next revision."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

Give the owner a real delete: a requirement leaves the record through its own writer, its board row closes first, its tombstone is written in the component's existing removed-format, and the cases it leaves behind are listed rather than destroyed; prove on a copy that replay still reconstructs the history.
