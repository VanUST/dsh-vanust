---
id: TASK-394
kind: task
title: "Proof: combined cases proofRuns for R-CLOSE and R-PLANVIEW"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:55:53.240Z
updatedAt: 2026-12-16T10:02:09.607Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev (expect 306), patch {} and proofRuns: R-CLOSE — case trebovanie-ne-zakryt-bez-verdikta-kritika-a-plan-zakryvaetsy, task task-mxnfqme6-nd2mt9, fresh green run mxpy9x8g-okajz-1 (single run covers AC-1+AC-2; wrong-product red mxpy9rjx-9jniy-1 recorded; verdict names it); R-PLANVIEW — attempt with case khronologiya-plana-s-neskolkimi-punktami-i-svyazyami-chitaem, task task-mxpvrb8m-89cvqf, fresh green run mxpya3i1-utmv9-1 (single run covers"
    done: false
  - text: "read the record current rev first; if a write moves rev use the new rev; keep the record ready; do not change requirement text/criteria/decisions"
    done: false
  - text: "report SHORT ≤15 lines: requirement | case | runId | taskId | outcome (PROVEN newRev or refusal code+message); final rev, proven count, errors/warnings; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxpyewnc-awvd0q
chore: true
choreReason: "Combined single-run cases now exist for R-CLOSE (TEST-043) and R-PLANVIEW (TEST-044) with wrong-product red, fresh green and verdicts; proofRuns can be recorded for R-CLOSE (both criteria in one run) and attempted for R-PLANVIEW (AC-3 design criterion remains)."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for R-CLOSE and R-PLANVIEW (analysis write only)"]
---

Record proofRuns for the combined single-run cases: R-CLOSE (TEST-043 run mxpy9x8g-okajz-1) and attempt R-PLANVIEW (TEST-044 run mxpya3i1-utmv9-1; AC-3 design criterion may stay partial — report exact refusal). Use analysis_upsert with expectedRev, patch {} and proofRuns; keep the record ready. Short report.
