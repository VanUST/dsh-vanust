---
id: TASK-383
kind: task
title: "Proof pack retry: proofRuns with traced implementing tasks and fresh verified runs"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:10:52.905Z
updatedAt: 2026-12-16T09:30:46.850Z
acceptance:
  - text: "for each requirement that has a verified automated acceptance case whose fresh green run covers the requirement's acceptance criteria, call analysis_upsert (ARCHITECT tool) with the record's current expectedRev, patch {} and proofRuns [{requirementId, taskId, caseId, runId}] naming the TRACED IMPLEMENTING task of that requirement (from the record's trace[].tasks — never the tester case task; a task whose preset is not tester and which is traced to that requirement), the caseId and the fresh gree"
    done: false
  - text: "prerequisites now satisfied: record rev 299+ ready, 44 requirements have owner basis (quoteHash 7481e6b2..., draft false), case library has 33 verified cases and 0 stale; earlier refusals to avoid: evidence_drift (now fresh green runs after the rerun), task not traced (use a traced implementing task from trace — if a requirement has no traced non-tester task, report it instead of attaching the case task), SELF_AUTHORED/SELF_RUN (implementer preset must not be tester), authority (owner basis now"
    done: false
  - text: "read the case record for each requirement to map reqId -> case -> fresh runId and covered criteria; skip a requirement whose criteria are only partly covered (e.g. R-PLANVIEW TEST-037 covers AC-1 only — report it, do not claim full proof) or whose case is unverified; for requirements with no case report 'no verified case'"
    done: false
  - text: "report SHORT ≤35 lines as a table: requirement | case | runId | taskId | outcome (PROVEN newRev or refusal code+reason); quote the final record rev, proven count and check errors/warnings; keep the record ready; if a write returns a validation error quote it and do not force; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxpwsv4g-3h6hhc
chore: true
choreReason: "Proof pack retry after the owner confirmed requirement bases (rev 299, 44 owner bases) and all verified acceptance cases were re-run on the current tree (32+ verified, 0 stale); the earlier refusals (authority, evidence_drift, untraced task, self-authored/run) are addressed."
nonScope: ["no file edits", "no changes to requirement text/criteria/decisions", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for verified requirements (analysis write only)"]
---

Proof pack retry: record proofRuns for the requirements whose fresh verified acceptance-case runs cover their criteria, naming the traced implementing task (non-tester) per requirement; prerequisites in place — record rev 299 with 44 owner bases, 33 verified cases and 0 stale after today's reruns. Report a table of outcomes (proven newRev or exact refusal), skip partial-coverage/no-case requirements with reason, keep the record ready. No file edits.
