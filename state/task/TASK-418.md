---
id: TASK-418
kind: task
title: "Tester: re-run six cases on final tree (evidence_drift) + verdicts"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:24:54.864Z
updatedAt: 2026-12-16T11:30:50.161Z
acceptance:
  - text: "The code batch is final (plugins analysis 0.1.94, state-feed 0.1.40, project-state 0.1.75, project-state-panel 0.151, taskboard 0.155, orchestrator 0.153 repacked and applied). Re-run these six acceptance cases on the CURRENT tree (/home/iustimov/dsh-kit) with their recorded runCommand (fresh green, exit 0) and record a fresh case_verify verdict naming requirement+case+new green runId: R-CHECK case trebovanie-bez-nazvannoy-proverki-otklonyaetsya-do-zapisi (tests/b13/intake.test.mjs); R-DOC case"
    done: false
  - text: "keep linkedTaskId / coveredCriterionIds / red record intact; do not edit drivers or product code; if a run fails on the current tree report the failure honestly (no fake); if a case surface hash changed the library requires the fresh green — that is exactly what this run records"
    done: false
  - text: "verify: case_list(stale) empty; lint-case-surfaces exit 0; check-file-size exit 0; report SHORT ≤15 lines table requirement | case | new green runId | exit | verdict; quote commands and exit codes; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxq1lgar-gx50bq
chore: true
choreReason: "Code and version-bump batch is final and installed; proof refused evidence_drift for R-CHECK/R-DOC/R-DURATION/R-LEGACYFIX and R-AUTORESUME/R-CONTROL were measured before the bumps — re-measure fresh greens and verdicts on the current tree so proofRuns can close them."
nonScope: ["no product code edits", "no driver edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: ["fresh greens + verdicts for six cases after final code batch (docs/cases via library)"]
---

Re-measure six acceptance cases on the final tree after the code batch and version bumps (R-CHECK, R-DOC, R-DURATION, R-LEGACYFIX, R-AUTORESUME, R-CONTROL): fresh green, verdicts, library consistent. Short report.
