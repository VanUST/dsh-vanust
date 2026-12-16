---
id: TASK-390
kind: task
title: "Proof pack final: proofRuns with fresh verdicts and runs"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:43:52.744Z
updatedAt: 2026-12-16T09:49:04.025Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev, patch {} and proofRuns [{requirementId, taskId, caseId, runId}] using the fresh green runs with verdicts recorded by the tester (every listed case has case_verify naming the requirement + this runId): R-ANSWER trebovanie-iz-dokumenta-lozhitsya-v-zapis-podtverzhdennym-pr task-mxpvw23e-wymx93 run mxpxthq3-qqi7s-1; R-BRIEFCTX brif-neset-vyderzhku-pravil-iz-oblasti-zadachi-ne-dlinnee-12 task-mxoncf4k-gtb01i run mxpxtj12-369wz-1; R-CHAIN zag"
    done: false
  - text: "read the record's current rev first (expect 299); if a write moves rev, use the new rev for the next; partial-coverage cases may be refused for criteria coverage — quote the refusal and report partial without forcing; keep the record ready; do not change requirement text/criteria/decisions"
    done: false
  - text: "report SHORT ≤35 lines table requirement | case | runId | outcome (PROVEN newRev or refusal code+reason); final record rev, proven count, errors/warnings; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxpy0njs-8yl9v1
chore: true
choreReason: "Proof pack final: the tester recorded case_verify verdicts on all 30 fresh green runs (plus task-wait red/green); independence, wrong-product red and verdict now all name the fresh runs; proofRuns should pass."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for verified requirements (analysis write only)"]
---

Proof pack final: record proofRuns for the requirements listed using the fresh green runs with case_verify verdicts and linked implementing tasks via analysis_upsert (expectedRev, patch {}, proofRuns); report PROVEN per requirement (new rev) or exact refusal; keep the record ready. No file edits.
