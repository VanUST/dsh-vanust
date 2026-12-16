---
id: TASK-385
kind: task
title: "Proof pack final: proofRuns with linked implementing tasks and fresh runs"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:30:43.514Z
updatedAt: 2026-12-16T09:41:08.039Z
acceptance:
  - text: "call analysis_upsert with the current expectedRev, patch {} and proofRuns [{requirementId, taskId, caseId, runId}] using the freshly measured green runs and the linked implementing tasks from the tester table (cases now have linkedTaskId === taskId; runs are green under that task with runBy tester); do not use old runIds"
    done: false
  - text: "table (requirement | case | taskId | green runId): R-ANSWER | trebovanie-iz-dokumenta-lozhitsya-v-zapis-podtverzhdennym-pr | task-mxpvw23e-wymx93 | mxpxgdib-s0ui3-1; R-BRIEFCTX | brif-neset-vyderzhku-pravil-iz-oblasti-zadachi-ne-dlinnee-12 | task-mxoncf4k-gtb01i | mxpxgepv-vl568-1; R-CHAIN | zagolovok-modulya-obyavlyaet-trebovaniya-i-proverku-zhurnal | task-mxonc9rm-kwnzmx | mxpxggxc-s4aik-1; R-CLOSE | compact-task-update-close-by-run-reference-no-case-run-in-th | task-mxncqlse-g3ygbb | mxpxgj12"
    done: false
  - text: "partial-coverage cases (compact-task-update, intake-draft, orchestrator-and-state-panel, every-authored, plan-parser, plan-punkty, a-requirement, one-case-verify, design-map) — attempt the write; if the tool refuses for uncovered criteria, quote the refusal and report that requirement as partial (do not force); for requirements with all criteria covered expect PROVEN"
    done: false
  - text: "report SHORT ≤35 lines table requirement | case | runId | outcome (PROVEN newRev or refusal code+reason); quote the final record rev, proven count, errors/warnings; record ready; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxpxjptk-teasj3
chore: true
choreReason: "Proof pack final pass: the tester relinked 28 verified cases to their implementing tasks with fresh red+green runs (case.linkedTaskId === the task now); record rev 299 ready with 44 owner bases; the proofRuns write now satisfies the linked-task rule."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for verified requirements (analysis write only)"]
---

Proof pack final pass: record proofRuns for the requirements listed (fresh green runs + linked implementing tasks, criterion coverage where full) via analysis_upsert with expectedRev, patch {} and proofRuns; report which requirements become proven and which are refused (with exact code) for partial coverage or any other reason; keep the record ready. No file edits.
