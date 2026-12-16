---
id: TASK-393
kind: task
title: "Proof gaps: combined single-run cases for R-CLOSE and R-PLANVIEW"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:49:56.335Z
updatedAt: 2026-12-16T09:58:57.164Z
acceptance:
  - text: "R-CLOSE: create ONE acceptance case (and its driver or extend the existing r-close driver) that covers BOTH criteria in a single run: AC-1 (a requirement cannot close without a critic verdict naming it) and AC-2 (plan completion refused while a registered document is stale, accepted after one architect pass). Record coveredCriterionIds ['AC-1','AC-2'], linkedTaskId task-mxnfqme6-nd2mt9, wrong-product red (old product /tmp/wrong-old or a targeted break of the r-close behaviour; exit 1 on its own"
    done: false
  - text: "R-PLANVIEW: create ONE acceptance case covering AC-1 and AC-2 together in a single run (chronology: several plan items and links many-to-many including planned items; AND window/adaptation: ≤8 items window around focus, collapse rows, narrow list, new/changed plan renders without manual setup, 2000-item perf) — reuse tests/cases/plan-window.test.mjs + plan-item-crud.test.mjs pieces or a new combined driver; record coveredCriterionIds ['AC-1','AC-2'], linkedTaskId task-mxpvrb8m-89cvqf, wrong-prod"
    done: false
  - text: "do not edit product code or workspace docs; do not edit drivers after a case's final green (if editing a driver is required to combine checks, do it before the final runs; file-size baseline only via --write-baseline if strictly needed); keep case library consistent: `case_list(stale)` empty, `node scripts/lint-case-surfaces.mjs` exit 0, `node scripts/check-file-size.mjs` exit 0"
    done: false
  - text: "report SHORT ≤20 lines: per requirement — caseId, linkedTaskId, coveredCriterionIds, red runId (wrong-product, exit 1), green runId (exit 0), verdict recorded or refusal with exact code; AC-3 status for R-PLANVIEW; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes"
    done: false
boardId: task-mxpy8fpq-fk0hzr
chore: true
choreReason: "Proof rule requires ONE run covering all criteria of a requirement; R-CLOSE and R-PLANVIEW are refused because their criteria are covered by separate cases. The acceptance seat must create one combined case+driver per requirement, measure red then green, and record the verdict."
nonScope: ["no product code edits", "no workspace docs edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE]
role: TESTER
scope: ["combined single-run acceptance cases for R-CLOSE and R-PLANVIEW (tests/cases drivers, docs/cases via library)"]
---

Close the last two proof gaps by the acceptance seat: one combined acceptance case per requirement covering all automatable criteria — R-CLOSE (AC-1 + AC-2 in one driver run) and R-PLANVIEW (AC-1 + AC-2 in one driver run), each with wrong-product red, fresh green and case_verify verdict; report honestly whether AC-3 (architect design document) can be a recorded case. Short report.
