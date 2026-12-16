---
id: TASK-414
kind: task
title: "Proof: proofRuns for R-CHECK, R-DOC, R-DURATION, R-LEGACYFIX (attach trace)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:16:04.833Z
updatedAt: 2026-12-16T11:29:37.317Z
acceptance:
  - text: "attach task task-mxn3zfvh-8727oq to requirement R-LEGACYFIX in the record trace (agent may write trace evidence; linkedTaskId of its case is task-mxn3zfvh-8727oq), then record proofRuns in ONE analysis_upsert with expectedRev 313, patch {} for four: R-CHECK case trebovanie-bez-nazvannoy-proverki-otklonyaetsya-do-zapisi run mxq0m5gv-18w4m-1 task task-mxn769sb-xejoq9; R-DOC case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy run mxq0x22y-89unb-1 task task-mxmzcpso-llxz27; R-DURATION c"
    done: false
  - text: "report each outcome; expect proven 29, unverified 17, ready, errors 0; if refused quote exact code/message (note: the record now returns all reasons at once); no file edits; no requirement text/criteria/decision changes; no restart/stop :3080/:3081/:3082; no kit-update; no commit; SHORT ≤12 lines"
    done: false
boardId: task-mxq1aiym-429a1h
chore: true
choreReason: "Record proofRuns for four requirements whose cases are now ready (coverage declared + R-DOC fresh green), attach the implementing task to R-LEGACYFIX trace; one analysis write. The orchestrator-side prove action is installed but not loaded in the running :3080 session until the owner restarts."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for 4 requirements + R-LEGACYFIX trace attach (analysis write)"]
---

Attach task task-mxn3zfvh-8727oq to R-LEGACYFIX trace and record proofRuns for R-CHECK, R-DOC, R-DURATION, R-LEGACYFIX in one analysis_upsert (expectedRev 313, patch {}). Quote outcomes and counts; keep the record ready. Short report.
