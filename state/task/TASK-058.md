---
id: TASK-058
kind: task
title: "W2-T5: one owner for the refusal prose"
status: done
revision: 6
createdAt: 2026-12-11T09:40:38.311Z
updatedAt: 2026-12-11T09:45:30.739Z
boardId: task-mxisph01-ixfnhi
chore: true
choreReason: "PLAN.md W2-T5: the board paraphrases sixteen refusal sentences the case library owns, so the same refusal has two wordings and the driver is red; one owner must provide the text."
nonScope: ["No change to any refusal condition or code", "No profile, no docs, no test deletion"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node tests/w2/refusal-prose.mjs → CASE_SUMMARY {failedProbes 0, probes 21, differingCodes 0}, exit 0 (before: 16 differing codes, exit 1)", "node --test plugins/taskboard/test/*.test.mjs → 129 pass, 0 fail, exit 0", "node scripts/check-role-table.mjs → role table ok, exit 0", "the before/after table names all 16 sentences; no code, status or condition changed"]
resultSummary: "Refusal prose has one owner: the case library's REASONS map, which the taskboard now reads instead of keeping its own copy; the sixteen divergences are gone and the driver is green, with no refusal code or condition changed."
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs]
---

Give the refusal prose one owner: export the sentence map from the case library, have the taskboard render it from that import, and clear all sixteen divergences the driver reports, so the same refusal reads the same wherever it appears.
