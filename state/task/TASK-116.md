---
id: TASK-116
kind: task
title: "One plan: merge five documents, delete the rest"
status: done
revision: 6
createdAt: 2026-12-14T07:57:45.614Z
updatedAt: 2026-12-14T08:29:59.044Z
boardId: task-mxmzcpso-llxz27
chore: true
choreReason: "The merge could not be written from the docs preset, which owns only registered documents; the plan lives at the repository root and must be written by a role that can, then the four sources deleted."
nonScope: ["No code, no tests, no profile", "Do not invent plan items: consolidate what the five documents say", "Do not edit docs/INDEX.md in this row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["PLAN.md rewritten as the single plan: 362 lines, sections Outcome, Current state, Precedence and conflicts (13 named conflicts), Remaining order R1/R2/R3/Release, then the item tables", "ids placed before deletion and after: 69/69 PLAN, 13/13 addendum, 23/23 addition 2, 38/38 change order, 38/38 addition 5 — 181 of 181, exit 0", "the four sources removed with literal paths (rm -v, exit 0), and the tree now holds none of them", "status counts of the 69 PLAN items: 16 DONE, 43 PARTIAL, 9 NOT STARTED, 1 DROPPED, each row carrying the artifact that proves it", "five items the audit found closed without an artifact stay marked: W1-T4, W3-T2, W7-T1, W7-T2 and the change order's section 4 claim"]
resultSummary: "The five plan documents are one plan: every id placed and proved by grep, each item with a status and the artifact that proves it, thirteen conflicts named with the revision that wins, the unapproved proposals kept apart, and the four source files deleted."
role: BACKEND
scope: [PLAN.md]
---

Write one root plan: every id of the five documents with an honest status and its evidence, the revision precedence stated, the unapproved proposals kept apart, and the four source files deleted only after a grep proves the merged file holds their ids.
