---
id: TASK-358
kind: task
title: "Z3 S2 (ARCH-SCOPE-1): orchestrator scope budget in brief + economy review accepts excess-closed task"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:55:49.534Z
updatedAt: 2026-12-15T16:00:37.449Z
acceptance:
  - text: "orch-brief.mjs: contractBlock renders a 'Scope budget' block when the task carries expectedFiles and/or expectedNetLines (files list + net line range; absent budget renders nothing, old briefs unchanged); briefParts includes it; reviewTargetBlock shows expected budget and the measured scopeUsage (net/files/excess) when present"
    done: false
  - text: "delegate_review with economy:true accepts 1–8 ids including a CLOSED task only when its scopeUsage.excess===true (a closed task without excess is still refused as before; normal review still requires review status); the tool description/schema mentions the economy rule when needed; orch-policy.mjs carries the one sentence: excess = scopeUsage.excess in the task_close reply, then delegate_review(ids, economy:true)"
    done: false
  - text: "tests: `node --test plugins/orchestrator/test/*.test.mjs` passes (count); new cases cover: brief with budget shows files+lines, brief without budget unchanged, reviewTargetBlock shows budget+fact, economy review accepts closed task with excess and refuses closed task without excess; `node scripts/check-file-size.mjs` exit 0, `node scripts/pack-plugin.mjs --dir plugins/orchestrator` exit 0 (new version quoted), `node scripts/check-portability.mjs` 25/25 exit 0; NEVER touch/stop :3080/:3081/:3082;"
    done: false
boardId: task-mxovtuah-3irls1
nonScope: ["no edits in plugins/taskboard/", "no product contract changes beyond economy acceptance rule and brief rendering", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: b0503721-bc9e-4cf6-856a-e9019a5a470b
preset: backend
reqIds: [R-SCOPEBUDGET]
role: BACKEND
scope: [plugins/orchestrator/lib/, plugins/orchestrator/test/, plugins/orchestrator/package.json]
sessions:
  - sessionId: b0503721-bc9e-4cf6-856a-e9019a5a470b
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:36:20.018Z
---

Implement Z3 S2 (ARCH-SCOPE-1, R-SCOPEBUDGET) in the orchestrator: render the task's scope budget (expectedFiles/expectedNetLines) in the delegation brief and the review target block together with the measured scopeUsage; make delegate_review with economy:true accept a closed task only when its scopeUsage.excess is true; carry the policy sentence. Tests, pack, checks. Short report.
