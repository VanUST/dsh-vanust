---
id: TASK-074
kind: task
title: "W7-T2: the full plan grammar"
status: done
revision: 6
createdAt: 2026-12-11T10:44:51.060Z
updatedAt: 2026-12-11T10:50:29.388Z
boardId: task-mxiv014f-zfgqz9
chore: true
choreReason: "PLAN.md W7-T2: the parser reads headings but not the plan's Appendix A grammar, so two W12 rows and the addendum's rows stay outside the machine-readable plan."
nonScope: ["No board, no panel, no record writing", "No change to either plan document"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["PLAN.md: 13 waves, 69 items, 19 decisions D2-D20, 4 tables (46 rows), 2 unclassified (W12-T1/T2 where the wave states no class); OWNER-ADDENDUM.md: 5 waves, 5 E-items, 8 E-D decisions, 0 unclassified", "fixture: 6 decisions D1-D6, 12 tables, 118 table rows, folding 149 Cf and 255 Greek — the numbers the acceptance names", "each document parsed twice is byte-identical (three sha256 pairs); an item, a wave and a decision quote hash match sha256sum computed outside the parser", "check-portability → 24/24, exit 0"]
resultSummary: "The plan grammar is implemented: Unicode folding, the D-row shapes into decisions, pipe tables, and a quote hash on every entity; the addendum's E-rows are itemised, and every row of both documents is classified or listed with its line, with two runs byte-identical."
role: BACKEND
scope: [scripts/parse-plan.mjs]
---

Finish the plan grammar: implement Appendix A (Unicode folding, the D1-D6 row shapes, tables, quote hash), itemise the addendum's E-rows from their own prose, and classify every row of both documents or list it as unclassified with its line.
