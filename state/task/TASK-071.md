---
id: TASK-071
kind: task
title: "W3-T2: apply the recorded test-reduction decision"
status: done
revision: 6
createdAt: 2026-12-11T10:22:52.159Z
updatedAt: 2026-12-11T10:34:57.494Z
boardId: task-mxiu7opf-oskgid
chore: true
choreReason: "PLAN.md W3-T2: the owner delegates the deletion list to me; the decision is made and recorded here, and the reduction must be applied and the suites kept green."
nonScope: ["No product code, no docs, no profile", "No re-pointing of surviving tests, no new test"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["clean clone of base 1418c5b, before and after exactly the seven edits: files 182 → 180, tests 859 → 854, pass 836 → 831, fail 17 → 17, the same 14 failing files (failures identical: true)", "live tree: the five touched plus two kept files → 39 tests, 39 pass, exit 0; CASE_NEGATIVE_CONTROL=expect-pre-fix on status-chip-theme still exits 1, so its red is preserved", "make test ONLY=plugins/project-state-panel 15/15, plugins/project-state 28/28, plugins/test-cases 16/16, plugins/orchestrator 16/16 — all exit 0"]
resultSummary: "The recorded reduction is applied: two source-text-only files and five constant restatements are gone, five tests fewer with an identical failure list, and the two files that turned out to assert behaviour or hold a red-mode control stayed."
role: BACKEND
scope: [plugins/project-state-panel/test/board-layout.test.mjs]
---

Apply the recorded reduction decision: delete the five constant restatements and the four source-substring-only files, keep everything else including the bundle-entry test and the red-mode controls, and prove the suites stay green with the counts before and after.
