---
id: TASK-396
kind: task
title: "Proof: R-CLOSE proofRuns after coverage declaration"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:02:08.651Z
updatedAt: 2026-12-16T10:03:29.372Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev (expect 306), patch {} and proofRuns [{requirementId:'R-CLOSE', taskId:'task-mxnfqme6-nd2mt9', caseId:'trebovanie-ne-zakryt-bez-verdikta-kritika-a-plan-zakryvaetsy', runId:'mxpy9x8g-okajz-1'}]; the case now declares coveredCriterionIds ['AC-1','AC-2'] and its single run covers both; quote the response ok/rev and the requirement's new status"
    done: false
  - text: "verify afterwards with analysis_read or the reply: R-CLOSE status proven, proven total 19, status ready, errors 0, warnings 4; if refused quote the exact code/message and do not force"
    done: false
  - text: "SHORT ≤10 lines; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxpyo5a8-avnw03
chore: true
choreReason: "R-CLOSE proof: the combined case TEST-043 now declares coveredCriterionIds ['AC-1','AC-2'] and keeps its fresh green run mxpy9x8g-okajz-1 with verdict; record proofRuns."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for R-CLOSE (analysis write only)"]
---

Record proofRuns for R-CLOSE on the combined case run mxpy9x8g-okajz-1 (case now declares coveredCriterionIds AC-1+AC-2) via analysis_upsert with expectedRev, patch {}; quote the new rev, status and proven count; keep the record ready. Short report.
