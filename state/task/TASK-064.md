---
id: TASK-064
kind: task
title: "W10-T1: the outline carries the purpose line"
status: done
revision: 6
createdAt: 2026-12-11T09:54:00.383Z
updatedAt: 2026-12-11T09:56:26.569Z
boardId: task-mxit6ny8-jd9rwk
chore: true
choreReason: "PLAN.md W10-T1: the outline returns signatures but not the one line that says what a symbol is for, so an agent still reads bodies to find out and pays for the whole file."
nonScope: ["No change to which languages are parsed", "No new gate, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe on a temp file: depth 1 attaches purpose only, depth 2 attaches purpose and keywords, the body marker never appears in the output, and a declaration without a block keeps exactly the previous keys", "measured on plugins/orchestrator/orchestrator.mjs (190,270 B): depth 1 outline 8,330 B before and after (95.6% saving), depth 2 13,158 B before and after (93.1%), two runs byte-identical", "node --test plugins/outline/test/*.test.mjs → 4 pass, 0 fail, exit 0 (9 declarations, 4 tests)"]
resultSummary: "The outline can carry the purpose: a contiguous PURPOSE/INPUTS/OUTPUTS/KEYWORDS block above a declaration contributes a one-line purpose (and keywords at depth 2 and deeper), bodies are never returned, and a file without the block is unchanged byte for byte."
role: BACKEND
scope: [plugins/outline/index.mjs]
---

Attach the purpose to the outline: a contiguous PURPOSE/INPUTS/OUTPUTS/KEYWORDS block above a declaration gives the outline its PURPOSE line and keywords, without returning bodies; measure the byte cost on orchestrator.mjs and prove two runs are byte-identical.
