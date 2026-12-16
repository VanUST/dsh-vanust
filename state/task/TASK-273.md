---
id: TASK-273
kind: task
title: "Audit PLAN.md / UX-PLAN.md vs the tree: what is genuinely still missing"
status: cancelled
revision: 6
createdAt: 2026-12-15T09:53:01.050Z
updatedAt: 2026-12-15T11:57:53.401Z
acceptance:
  - text: "every row of the plan's status tables with status NOT STARTED or PARTIAL, plus each item in the block/stage lists (Block 0–4, R1–R3, ADDITION 7–10 items) and DoD rows not marked DONE, is re-checked against the tree rather than taken from the status word: verdict implemented-now / partial (what exists, file:line, what is missing) / genuinely absent / superseded"
    done: false
  - text: "the report is one ranked list (most user-visible or highest-risk first) with plan line reference, the one-line smallest next step, and a short count summary at the top; items that are done in the tree despite a stale table status are named as done (so the table can be corrected)"
    done: false
  - text: "read-only: no edits, no tests; report SHORT: ≤40 lines"
    done: false
boardId: task-mxoiwnuz-nalc4g
chore: true
choreReason: "Owner asked which other items of the plan were missed; a read-only audit of the plan tables against the tree, changes nothing."
nonScope: ["no edits, no fixes — audit report only", "no restart, no commit"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
role: CONTEXT
scope: ["plan vs tree audit: read-only report"]
---

Audit which items of PLAN.md and UX-PLAN.md are still not implemented in the tree: re-check every NOT STARTED and PARTIAL row of the status tables, the block/stage lists (Block 1–4, R1–R3, ADDITION 7–10) and the DoD rows, against the actual code and tests (file:line evidence); report a ranked list of genuine gaps with plan line reference and the smallest next step, a count summary, and the stale rows that are now done; do not re-report the two in-flight items (panel rework TASK-271, document intake TASK-272). Read-only.
