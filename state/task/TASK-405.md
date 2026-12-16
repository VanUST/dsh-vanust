---
id: TASK-405
kind: task
title: "Proof: proofRuns for the 6 debt requirements closed by TEST-045..050"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:54:02.112Z
updatedAt: 2026-12-16T11:02:28.955Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev (expect 307), patch {} and proofRuns for the six freshly verified cases (linkedTaskId must equal the proof taskId): R-WAIT case ozhidanie-zadachi-prosypaetsya-na-izmenenie-lyuboy-zadachi-d run mxq0erhd-uzp32-1 task task-mxn215sa-tm896c; R-PROSE case predlozhenie-otkaza-u-odnogo-vladeltsa-doska-chitaet-predlozh run mxq0eu8n-w2hw9-1 task task-mxnbtgs0-gnvdwc; R-DOCSRC case obshchiy-blok-dokumentatsii-v-promptakh-profilya-generiruets run mx"
    done: false
  - text: "verify after write: some requirements proven (expect proven 25, unverified 21, debt 21), record ready, errors 0; if any is refused quote the exact code/message and continue the rest (report each outcome)"
    done: false
  - text: "SHORT ≤15 lines table requirement | outcome (proven/refusal); final rev, proven/unverified counts, errors/warnings; no file edits; no requirement text/criteria/decisions changes; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxq0ij6j-0yyc73
chore: true
choreReason: "The tester batch verified 6 of the 27 debt requirements (cases TEST-045..050, wrong-product red + fresh green + verdict); the ARCHITECT seat records proofRuns so the record marks them proven (debt 27 -> 21)."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for 6 requirements (analysis write only)"]
---

Record proofRuns for the six freshly verified debt requirements (R-WAIT, R-PROSE, R-DOCSRC, R-COMPACT, R-PACK, R-ATTACHINHERIT) from the tester batch cases TEST-045..050 via analysis_upsert with expectedRev, patch {}; quote each outcome and the new proven/debt counts; keep the record ready. Short report.
