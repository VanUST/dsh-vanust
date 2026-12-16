---
id: TASK-289
kind: task
title: "W0-T2/W0-T3: analysis restore and board triage reports (read-only)"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:57:53.124Z
updatedAt: 2026-12-15T14:37:58.361Z
acceptance:
  - text: "W0-T2 report: the analysis restore question answered from the real state — how many analysis records exist, what the board rows look like vs the ledger (open rows that reference missing records, records without rows), with counts and file:line; W0-T3 board triage: how many tasks exist (open/closed), which rows look stale/duplicate/orphaned, grouped by category with counts"
    done: false
  - text: "the report is a concise artifact in the task result (no new file under the repo unless the plan names one; do not edit state/ or any source), naming what the owner should do for each category (close, cancel, ignore, nothing)"
    done: false
  - text: "read-only; no restart; commit nothing; report SHORT: ≤25 lines with the counts"
    done: false
boardId: task-mxond5ql-47s1zs
chore: true
choreReason: "PLAN items W0-T2/W0-T3 (restore analysis and board triage reports) from the audit's remaining gaps; read-only report."
nonScope: ["no edits anywhere in the repo or state", "no restart, no commit"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
role: CONTEXT
scope: ["report: W0-T2 analysis restore and W0-T3 board triage, read-only"]
---

PLAN items W0-T2 and W0-T3 (remaining gaps from the audit): produce the analysis restore report and the board triage report from the real state — counts of analysis records, board rows by status, stale/duplicate/orphaned categories with file:line evidence, and the recommended action per category. Read-only, concise report.
