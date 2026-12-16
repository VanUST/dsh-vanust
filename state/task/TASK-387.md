---
id: TASK-387
kind: task
title: "Proof pack retry 2: proofRuns after wrong-product reds and fresh greens"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:41:05.961Z
updatedAt: 2026-12-16T09:43:53.814Z
acceptance:
  - text: "call analysis_upsert with the current expectedRev, patch {} and proofRuns [{requirementId, taskId, caseId, runId}] using these fresh green runs (all wrong-product red then green recorded under the linked implementing task): R-ANSWER trebovanie-iz-dokumenta-lozhitsya-v-zapis-podtverzhdennym-pr task-mxpvw23e-wymx93 run mxpxthq3-qqi7s-1; R-BRIEFCTX brif-neset-vyderzhku-pravil-iz-oblasti-zadachi-ne-dlinnee-12 task-mxoncf4k-gtb01i run mxpxtj12-369wz-1; R-CHAIN zagolovok-modulya-obyavlyaet-trebovaniya"
    done: false
  - text: "read the record current rev first (expect 299 if no other write); if a write moves rev, use the current rev for the next; if the tool refuses a requirement for uncovered criteria (partial cases: compact-task-update, intake-draft, orchestrator-and-state-panel, every-authored, plan-parser, plan-punkty, a-requirement, one-case-verify, design-map) quote the refusal and report partial; do not force and do not touch requirement text/criteria/decisions"
    done: false
  - text: "report SHORT ≤35 lines table requirement | case | runId | outcome (PROVEN newRev or refusal code+reason); final record rev, proven count, errors/warnings; record ready; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxpxwxx4-gzlp5x
chore: true
choreReason: "Proof pack retry after the tester recorded wrong-product red + fresh green for all 28 relinked cases (FR6 NOT_WRONG_PRODUCT_RED and evidence_drift resolved); linkedTaskId equals the proof task, owner bases confirmed (rev 299)."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for verified requirements (analysis write only)"]
---

Proof pack retry: record proofRuns for the listed requirements using the fresh green runs (wrong-product red then green, linked implementing task) via analysis_upsert with expectedRev, patch {} and proofRuns; report PROVEN per requirement (new rev) or the exact refusal reason; keep the record ready. No file edits.
