---
id: TASK-375
kind: task
title: "Proof pack: record verified case runs as proofRuns → requirements proven"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:45:56.152Z
updatedAt: 2026-12-16T09:01:59.685Z
acceptance:
  - text: "for every requirement with a verified automated acceptance case run, attempt to record it proven through the analysis tool that accepts proofRuns: read the exact tool contract first (analysis_schema / analysis_read / the refusal message from analysis_delta: 'pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run'); use analysis_upsert (ARCHITECT role has it) with the record's expectedRev, patch {}, proofRuns list and the required human layer; never write owner"
    done: false
  - text: "candidates (verified cases from case_list, with linked task and last verified run): R-PLAN case plan-svyazyvaet-punkty-s-trebovaniyami-keysami-i-zadachami-d run mxoq17ii-0p8es-1 task task-mxopvlme-nqllwo (also plan-parser-fills-architecture-data-contracts-invariants-and run mxnecw8k-w4mdp-1 task null); R-INTAKE povtornyy-razbor-dokumenta-nichego-ne-dobavlyaet-a-v-zapisyakh run mxoq19hp-asqab-1 task task-mxopvlme-nqllwo; R-CHAIN zagolovok-modulya-obyavlyaet-trebovaniya-i-proverku-zhurnal run mxoq"
    done: false
  - text: "report SHORT ≤25 lines: for each attempted requirement — PROVEN (new rev, quoted) or REFUSED with exact code/message; do not chase refusals beyond naming the missing condition; leave the record ready and re-sealed; quote the final record rev, proven count and check errors"
    done: false
  - text: "do not touch code/docs/tests/files; no restart/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxpvy5go-7ztn3e
chore: true
choreReason: "Proof pack: verified automated acceptance cases exist for many requirements (case library lists 32 verified) but the record shows only 2 proven; the orchestrator's analysis_delta refuses proofRuns as owner-only field and asks to pass proofRuns through the analysis write — the ARCHITECT seat owns analysis_upsert and can record the runs naming task/case/run."
nonScope: ["no code/docs/tests/file edits", "no changes to requirement text/criteria/decisions (owner fields)", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for verified requirements (analysis write only)"]
---

Proof pack: use analysis_upsert (ARCHITECT) to record the independent measured runs of the verified acceptance cases into the record so requirements become proven — pass proofRuns [{requirementId, taskId, caseId, runId}] with the correct implementing task per requirement (candidate list in constraints), quote per requirement the outcome (proven at new rev, or refusal code/message), keep the record ready. No file edits.
