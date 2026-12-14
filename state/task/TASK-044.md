---
id: TASK-044
kind: task
title: "E-W5a: close a measured row without proving its requirement"
status: done
revision: 6
createdAt: 2026-12-11T09:07:35.487Z
updatedAt: 2026-12-11T09:11:56.303Z
boardId: task-mxiriywz-nl7k00
chore: true
choreReason: "OWNER-ADDENDUM E-W5/E-D4: the close-guard refuses the last open task of an unproven requirement, so a measured, tested row cannot be accepted; the guard must keep the requirement unproven instead of blocking the close."
nonScope: ["No taskboard edit", "No change to how a requirement becomes proven", "No docs, no repack in this row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["copy of the live record, guard via apply(): a foreign case is refused naming the requirement's current criteria (AC-1..AC-3); a run covering the requirement's own criterion passes the guard; a close with no run keeps the original refusal naming the task", "after the probe the record is unchanged: rev 23, R-SEAT unverified, debt 0", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0"]
resultSummary: "The deadlock is gone without weakening evidence: a traced row closes on a measured run while its requirement stays unverified and the debt count unchanged; a row without a run, or with a run whose case names no current criterion, is still refused and the refusal names the criterion."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Remove the deadlock without weakening evidence: a traced row closes on its own criteria and a measured run even while its requirement stays unverified, and the record keeps showing that requirement as unproven with its debt; a row that owes a case still cannot close without one, and the refusal names the criterion. Prove both directions on a copy of the live record.
