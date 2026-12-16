---
id: TASK-392
kind: task
title: "Proof gaps: proofRuns for R-DOCTRUTH, R-CLOSE, R-PLANVIEW"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:49:02.942Z
updatedAt: 2026-12-16T09:55:54.158Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev (expect 305), patch {} and proofRuns for the closed gaps: R-DOCTRUTH — case dokumentatsiya-govorit-pravdu-o-punkte-plana-ct-plan-razdel, task task-mxorj6z6-2p6rl6, fresh green run mxpy4m7i-ovtft-1 (wrong-product red on /tmp/wrong-docs recorded); R-CLOSE — both criteria: case a-requirement-cannot-close-without-a-critic-verdict-naming-i task task-mxnfqme6-nd2mt9 run mxpxv8j7-q6ay3-1 (AC-1) plus the new case zavershenie-plana-otklonyaetsya-"
    done: false
  - text: "read the record for the current rev first; if a write moves rev use the new rev for the next; keep the record ready; do not change requirement text/criteria/decisions"
    done: false
  - text: "report SHORT ≤20 lines: requirement | case(s)+runId(s) | taskId | outcome (PROVEN newRev or refusal code+message); final rev, proven count, errors/warnings; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxpy7b0c-a1yrhs
chore: true
choreReason: "Proof gaps closed by the tester: R-DOCTRUTH got a docs-differing wrong-product red + fresh green + verdict; R-CLOSE AC-2 and R-PLANVIEW AC-2 got new verified cases with wrong-product red + fresh green + verdict; record proofRuns for them now."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for the closed gaps (analysis write only)"]
---

Record proofRuns for the closed proof gaps: R-DOCTRUTH (fresh docs wrong-product red + green + verdict), R-CLOSE (AC-1 + AC-2 cases), and attempt R-PLANVIEW (AC-1 + AC-2; AC-3 design criterion may stay partial — report exact refusal). Use analysis_upsert with expectedRev, patch {} and proofRuns; keep the record ready. Short report.
