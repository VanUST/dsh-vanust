---
id: TASK-413
kind: task
title: "Tester follow-up: R-CHECK/R-DURATION coverage + R-DOC re-run (evidence_drift)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:04:29.740Z
updatedAt: 2026-12-16T11:16:33.333Z
acceptance:
  - text: "R-CHECK case trebovanie-bez-nazvannoy-proverki-otklonyaetsya-do-zapisi: read with case_get, declare coveredCriterionIds ['AC-1'] matching the requirement current criteria (AC-1), keep verified + verdict; report new rev/status"
    done: false
  - text: "R-DURATION case otchet-analiza-sessiy-zapisyvaet-dlitelnost-raboty-i-chestno: read with case_get, declare coveredCriterionIds ['AC-1','AC-2'], keep verified + verdict; report new rev/status"
    done: false
  - text: "R-DOC case zaregistrirovannyy... (zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy): proof refused evidence_drift 'measures bytes that changed before this close; re-run the case against the current tree' — re-run its existing driver on the current tree (case_run green runCommand as recorded; if surface hash changed it must re-measure), then re-record the case_verify verdict naming R-DOC, case and new green runId; if the driver fails on current tree report the failure (do not fake)"
    done: false
  - text: "library still consistent: case_list(stale) empty after; lint-case-surfaces exit 0; check-file-size exit 0; no product code changes; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤12 lines: per requirement caseId, new coveredCriterionIds/rev, new green runId (for R-DOC), verdict present, exit codes"
    done: false
boardId: task-mxq0w9o0-hoh9ns
chore: true
choreReason: "Proof pass refusals after rev 309: R-CHECK and R-DURATION cases declare no current criterion (need coveredCriterionIds); R-DOC case must be re-run on the current tree (evidence_drift). Three BACKEND fix tasks are running on unrelated files."
nonScope: ["no product code edits", "no driver edits unless strictly required (report first)", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: ["coverage metadata R-CHECK/R-DURATION + R-DOC fresh green and verdict (docs/cases via library)"]
---

Small tester follow-up after rev 309 proof refusals: declare coveredCriterionIds on the R-CHECK and R-DURATION cases (keeping verified+verdict); re-run the R-DOC case on the current tree (evidence_drift) and record a fresh green + verdict. Short report.
