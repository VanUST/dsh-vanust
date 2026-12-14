---
id: TASK-072
kind: task
title: "W7-T1: parse the plan into stable items"
status: done
revision: 6
createdAt: 2026-12-11T10:34:51.942Z
updatedAt: 2026-12-11T10:44:56.624Z
boardId: task-mxiumm80-417twe
chore: true
choreReason: "PLAN.md W7-T1: the plan is prose, so the board cannot show what a wave contains and nobody can tell which row is still missing."
nonScope: ["No board, no panel, no case", "No change to the plan documents"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/parse-plan.mjs PLAN.md → exit 0, counts {waves 13, items 69, unclassified 2, withRole 68, byClass {L0 5, L1 24, L2 38, unknown 2}}; the two unclassified are W12-T1/T2, where the plan states no class", "two runs of the same document are byte-identical (sha256 4190a744… both, cmp clean) for PLAN.md and OWNER-ADDENDUM.md", "stability probe: a copy with an inserted blank line shifts every line number, ids unchanged 69/69", "malformed fixture: four named unclassified findings with line numbers, nothing invented"]
resultSummary: "The plan is machine-readable: a parser yields 13 waves and 69 rows with stable ids, role, class and verification level, reports the two rows it cannot classify instead of guessing, and two runs are byte-identical."
role: BACKEND
scope: [scripts/parse-plan.mjs]
---

Make the plan machine-readable: a parser that yields every wave and every row with a stable id, its role and verification level, and lists what it could not classify rather than guessing; prove it on both plan documents and show two runs are byte-identical.
