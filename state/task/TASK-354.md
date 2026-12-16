---
id: TASK-354
kind: task
title: "Z3 S1 (ARCH-SCOPE-1): taskboard budget fields + measureBudget scopeUsage at close"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:36:07.402Z
updatedAt: 2026-12-15T15:55:49.206Z
acceptance:
  - text: "optional task fields: `expectedFiles: string[]` (must be inside scope; refused otherwise) and `expectedNetLines: {min:number,max:number}` accepted by task_create and task_update, copied with scope in service-writes.mjs, listed in TASK_UPDATE_FIELDS and ROW_FIELDS; a task without them behaves exactly as before (old tests green)"
    done: false
  - text: "measurement: new measureBudget(task, cwd) next to classifyChange (taskboard/lib/apply-state.mjs) runs `git diff --numstat <baseCommit> -- <own paths>` (no new dependency), writes `scopeUsage` = {measured,added,deleted,net,churn,files[],unexpected[],missing[],excess}; excess = net > expectedNetLines.max OR a changed file outside expectedFiles; missing baseCommit => measured:false and excess:false; a clean base (no changes) => measured:true net 0"
    done: false
  - text: "close: scopeUsage is recorded on the task result but adds NO findings, so task_close is not blocked; close reply carries `economyReview:true` and `call:'delegate_review(ids, economy:true)'` only when excess is true; existing close-gates tests unchanged and passing; new tests cover: measured within budget (no excess, close ok), excess net lines (economyReview true, still closes), unexpected file (excess), no baseCommit (measured false), old task without budget (scopeUsage absent or measured false"
    done: false
  - text: "tests: `node --test plugins/taskboard/test/*.test.mjs` passes (count), `node scripts/check-file-size.mjs` exit 0, `node scripts/pack-plugin.mjs --dir plugins/taskboard` exit 0 (new version quoted), `node scripts/check-portability.mjs` 25/25 exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; report SHORT ≤25 lines"
    done: false
boardId: task-mxov5u0r-jy7i0i
nonScope: ["no orchestrator/delegation-brief changes (S2)", "no edits outside plugins/taskboard/", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5387abf5-dfe2-4804-adc3-5758c2b7bcf8
preset: backend
reqIds: [R-SCOPEBUDGET]
role: BACKEND
scope: [plugins/taskboard/lib/, plugins/taskboard/test/, plugins/taskboard/package.json, plugins/cc-dsh-taskboard-]
sessions:
  - sessionId: 5387abf5-dfe2-4804-adc3-5758c2b7bcf8
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:35:59.847Z
---

Implement Z3 S1 (ARCH-SCOPE-1, R-SCOPEBUDGET) in the taskboard: optional expectedFiles/expectedNetLines fields on a task (create/update, persisted), a measureBudget taskboard hook that runs git diff --numstat from baseCommit over the task's paths and writes scopeUsage (measured, added, deleted, net, churn, files, unexpected, missing, excess) on close without blocking, and the close reply marking economyReview + delegate_review(ids, economy:true) when excess. Tests, pack, checks. Short report.
