---
id: TASK-395
kind: task
title: "R-CLOSE case coverage: declare coveredCriterionIds AC-1+AC-2 (TEST-043)"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:58:56.287Z
updatedAt: 2026-12-16T10:45:59.873Z
acceptance:
  - text: "case trebovanie-ne-zakryt-bez-verdikta-kritika-a-plan-zakryvaetsy (R-CLOSE, TEST-043) declares both covered criteria: read it with case_get (note expectedRevision), then case_update coveredCriterionIds ['AC-1','AC-2'] (keep criterionId AC-1 or set as the tool allows; do not change requirement/command/checks); if the update drops verification (stale / needs red), re-record its existing wrong-product red run (case mxpy9rjx-9jniy-1 cwd /tmp/wrong-old is a wrong-product red under linked task task-mx"
    done: false
  - text: "verify afterwards: case_get shows coveredCriterionIds includes AC-1 and AC-2, status verified, lastVerified.runId carries a case_verify verdict for R-CLOSE; case_list(stale) empty; lint-case-surfaces exit 0; check-file-size exit 0; no product or docs edits; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤12 lines with the final revision, coveredCriterionIds, green runId, verdict present yes/no and exit codes"
    done: false
boardId: task-mxpyj2hv-52a2ke
chore: true
choreReason: "R-CLOSE proof refused because the combined acceptance case (TEST-043) declares only criterionId AC-1 and no coveredCriterionIds although its single run asserts both AC-1 and AC-2; the acceptance seat must declare the coverage (and re-measure/verdict if the library drops verification on that edit)."
nonScope: ["no product code edits", "no workspace docs edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE]
role: TESTER
scope: ["R-CLOSE combined case metadata (docs/cases via library)"]
---

Fix the R-CLOSE combined case metadata: declare coveredCriterionIds ['AC-1','AC-2'] on case trebovanie-ne-zakryt-bez-verdikta-kritika-a-plan-zakryvaetsy (TEST-043), re-measure red/green and re-record the case_verify verdict if the edit drops verification; confirm case verified with coverage and library stale empty. Short report.
