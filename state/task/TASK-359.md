---
id: TASK-359
kind: task
title: "Z3 S1 acceptance case (R-SCOPEBUDGET): budget measured at close, excess routes to economy review"
status: cancelled
revision: 7
createdAt: 2026-12-15T15:55:50.647Z
updatedAt: 2026-12-15T16:03:14.447Z
acceptance:
  - text: "an independent acceptance case for R-SCOPEBUDGET's measurement half (taskboard part, S1 done in plugins/taskboard 0.153): a real test file under tests/cases/ (or the case root the library uses) and its exact run command; observed RED (the check fails against the previous behaviour or a controlled wrong product) recorded, then GREEN on the current tree (test pass, exit 0) — case recorded with case_record/case_update naming requirement R-SCOPEBUDGET, criterionIds it covers (from the record's accep"
    done: false
  - text: "coverage: task with budget within limits closes with scopeUsage measured and excess false; a task whose net lines exceed expectedNetLines.max closes (NOT blocked) and the close reply carries economyReview:true + delegate_review(ids, economy:true); a changed file outside expectedFiles marks excess; a task without baseCommit records measured:false and no excess; a task without budget behaves as before"
    done: false
  - text: "NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits (test + case files only; if a real defect appears, report it to BACKEND instead of fixing); quote commands, outputs, exit codes; SHORT report ≤25 lines with caseId, runId, covered criteria"
    done: false
boardId: task-mxovun6h-pocmwv
chore: true
choreReason: "Independent acceptance case for the Z3 scope budget (R-SCOPEBUDGET, ARCH-SCOPE-1): S1 implemented the taskboard measurement; the record's requirement needs a measured case (wrong-product red then green) by the tester seat."
nonScope: ["no product edits in plugins/", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: [tests/cases/, docs/cases/]
---

Write and run the independent acceptance case for R-SCOPEBUDGET (taskboard measurement, S1): a real test file under tests/cases + exact run command, observed red against the pre-budget behaviour / wrong product, then green on the current tree; record the case with its covered criteria and run reference; cover within-budget, excess lines (close not blocked, economyReview true), unexpected file, no baseCommit (measured false), old task without budget. Test and case files only. Short report.
