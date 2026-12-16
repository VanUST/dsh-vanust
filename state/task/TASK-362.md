---
id: TASK-362
kind: task
title: "Z3 S2 acceptance case (R-SCOPEBUDGET): brief scope budget + economy review with excess"
status: cancelled
revision: 7
createdAt: 2026-12-15T16:02:26.685Z
updatedAt: 2026-12-16T08:20:36.072Z
acceptance:
  - text: "independent acceptance case for the S2 half of R-SCOPEBUDGET (orchestrator brief + economy review): a real test under tests/cases/ with its exact run command; observed RED on the previous product (git clone at HEAD 0d7efad or the pre-S2 orchestrator — wrong product lacks the budget block / economy rule), then GREEN on the current tree (exit 0); case recorded via case library naming requirement R-SCOPEBUDGET with criterion ids it covers (read the record acceptance; AC-1 brief names expected scope"
    done: false
  - text: "scenarios: delegation brief for a task with expectedFiles/expectedNetLines prints the Scope budget (files + net range); a task without a budget produces no Scope budget block and an unchanged brief; reviewTargetBlock shows expected budget and measured scopeUsage (net/files/excess); delegate_review economy:true accepts a done task only when result.scopeUsage.excess===true; refuses a done task without excess and refuses a done task in a normal review; a review-status task behaves as before (2-8 id"
    done: false
  - text: "NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits (tests/cases + docs/cases only; report a real defect to BACKEND instead of fixing); quote commands, outputs, exit codes; SHORT report ≤20 lines with caseId, runId, covered criteria"
    done: false
boardId: task-mxow15b5-guddj1
chore: true
choreReason: "Independent acceptance case for the Z3 scope budget S2 half (R-SCOPEBUDGET, ARCH-SCOPE-1): brief rendering and economy review acceptance; TEST-035 covers only the taskboard close half."
nonScope: ["no product edits in plugins/ or scripts/", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: [tests/cases/, docs/cases/]
---

Write and run the independent acceptance case for the Z3 S2 half of R-SCOPEBUDGET: brief prints Scope budget (files + net range) and reviewTargetBlock shows budget + measured fact; delegate_review economy:true accepts a closed task only when result.scopeUsage.excess is true, refuses otherwise; observed red on the previous product then green on the current tree; record the case with covered criteria and run reference. Tests/cases and docs/cases only. Short report.
