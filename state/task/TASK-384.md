---
id: TASK-384
kind: task
title: "Proof pack: relink verified cases to implementing tasks + fresh red/green runs"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:19:36.525Z
updatedAt: 2026-12-16T09:32:37.241Z
acceptance:
  - text: "for every verified automated acceptance case whose linkedTaskId is a tester task (or null), relink it via case_update linkedTaskId to the IMPLEMENTING (non-tester) task traced to the case's requirement in docs/analysis/harness-workflow.json trace (read trace[].tasks for the requirement; read state/task/TASK-nnn.md mirrors to confirm role/preset; prefer the task whose role implemented the behaviour, e.g. R-SCOPEBUDGET: byudzhet-oblasti -> task-mxov5u0r-jy7i0i (taskboard S1), brif-nazyvaet -> task"
    done: false
  - text: "after each relink, the case needs fresh evidence under the new linked task: run its red (CASE_NEGATIVE_CONTROL or wrong product as the case uses) then its green on the current tree through case_run (cwd /home/iustimov/dsh-kit) so the case returns to verified with linkedTaskId = implementing task; do not change requirement text, runCommand or checks; a case whose red cannot be produced is reported, not faked"
    done: false
  - text: "cases whose requirement acceptance is only partly covered by one case (e.g. R-NAV2 AC-1 only, R-PLAN plan-parser AC-2 only, R-PLANVIEW AC-1 only) still get relinked/re-run but are marked partial in the report; cases where no non-tester traced task exists for their requirement are reported with the trace list instead of linking a tester task"
    done: false
  - text: "report SHORT ≤35 lines as a table: caseId | reqId | linkedTaskId | red runId | green runId | status; then counts (verified/stale/unverified), `case_list(status stale)` result, `node scripts/lint-case-surfaces.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits"
    done: false
boardId: task-mxpx502n-692wt5
chore: true
choreReason: "Proof pack blocker: the acceptance rule requires case.linkedTaskId === the implementing task named in proofRuns (analysis-service-evidence.mjs:96-103); every case is currently linked to the tester task that wrote it (06–08375/362/373), so every proofRuns attempt is refused. The intended contract is that a case judges the implementing task; relink and re-measure, then the proof write succeeds."
nonScope: ["no product code edits", "no change to case requirement text / runCommand / checks", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: ["case library relink + red/green re-run for verified cases (docs/cases via library; drivers if a red mechanism missing)"]
---

Proof pack fix: relink every verified acceptance case to its traced implementing (non-tester) task — the acceptance rule requires case.linkedTaskId === proofRuns taskId — then record fresh red (negative control / wrong product) and green runs through the case library so each case is verified again under the implementing task. Report the case→requirement→task→run table, partial-coverage and no-task cases. Short report.
