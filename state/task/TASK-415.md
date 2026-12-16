---
id: TASK-415
kind: task
title: "Tester: acceptance cases for R-AUTORESUME and R-CONTROL (gaps implemented)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:16:28.861Z
updatedAt: 2026-12-16T11:25:20.176Z
acceptance:
  - text: "Acceptance cases for the two debt requirements whose product gaps were just implemented (BACKEND task task-mxq0v684-khzsqp): R-AUTORESUME (criteria in docs/analysis/harness-workflow.json: AC-1/AC-2/AC-3 — auto-resume sends the 'продолжить' message to interrupted executors as well as root followup/steer, an unavailable session leaves the task active; read exact text) and R-CONTROL (AC-1 deletion tombstone + closes task + reports orphaned cases; AC-2 replay shows the deleted row marked deleted). W"
    done: false
  - text: "for each: linkedTaskId = a traced non-tester implementing task of the requirement (R-AUTORESUME trace has task-mxq0v684-khzsqp and older ones — pick one traced implementing task; R-CONTROL likewise — check trace), coveredCriterionIds = all criteria, wrong-product red on a disposable copy of the current tree with targeted break (e.g. remove the executor message in auto-resume; remove tombstone reader/marking; confirm also the pre-change /tmp/wrong-debt if it still fails honestly), fresh green on"
    done: false
  - text: "do not edit product code; drivers under tests/ and docs/cases via library only; all driver edits before final greens; library stale 0; lint-case-surfaces exit 0; check-file-size exit 0 (update baseline via --write-baseline only if genuinely grown, report); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤15 lines table req | case | task | red runId | green runId | covered | outcome; quote commands and exit codes"
    done: false
boardId: task-mxq1aub4-ylmnm4
chore: true
choreReason: "BACKEND implemented the two product gaps (R-AUTORESUME AC-3 executor notification, R-CONTROL AC-2 tombstone replay) and updated tests; the acceptance seat must write the acceptance cases with wrong-product red, fresh green and verdict so the requirements can be proven."
nonScope: ["no product code edits", "no docs edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-AUTORESUME, R-CONTROL]
role: TESTER
scope: ["acceptance cases for R-AUTORESUME and R-CONTROL (tests/cases + docs/cases via library)"]
---

Write and verify acceptance cases for R-AUTORESUME and R-CONTROL after the product gaps were implemented: one driver per requirement asserting all criteria in one run, linked traced implementing task, wrong-product red, fresh green, case_verify verdict. Short report.
