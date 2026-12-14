---
id: TASK-050
kind: task
title: "W3-T1: classify every test before any deletion"
status: done
revision: 6
createdAt: 2026-12-11T09:23:11.157Z
updatedAt: 2026-12-11T11:37:36.224Z
boardId: task-mxis2yz6-ykv8ef
chore: true
choreReason: "PLAN.md W3-T1: before any test is deleted, every test file must be classified and its invariant row named, so the deletion list is the owner's to approve and nothing silently disappears."
nonScope: ["No deletion, no edit, no new test", "No product code"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
resultEvidence: ["classification table: 160 files — 121 keep, 29 D1, 3 D1+D3, 5 D3, 1 D4, 1 D1 red-mode-only; 4 whole-file deletions plus plugins/designmap/test/index.test.mjs with W2-T1; one whole-file migration (role-spellings)", "node scripts/test-all.mjs --list → 190 of 190 steps selected, exit 0 (126 plugin tests + 10 scripts/test + 34 acceptance tests + 20 proof scripts)", "node scripts/check-role-table.mjs → 21 PASS, exit 0; with a profile missing the two allow lines → still 21 PASS, exit 0 (the blind spot the migration must close)", "B13_PROFILE/B16_PROFILE probes → exit 1 with 'analysis_intake is missing from the root allow-list' and 'clarity_signal is missing…'"]
resultSummary: "Every one of 160 test files is classified with the invariant row it guards or an explicit 'no row': 121 keep, 33 need named line deletions, 4 files go whole plus designmap/index.test.mjs with W2-T1, and one file migrates into check-role-table; the migration target cannot yet see the two mounting assertions, which the report names with a repro."
role: REVIEWER
scope: [tests/b7/change-class.test.mjs]
---

Classify every test file for the reduction wave: one row per file with its class (D1-D4 or KEEP), the invariant row it guards, and a verdict, so the owner approves a concrete list before anything is deleted.
