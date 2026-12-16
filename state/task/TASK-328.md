---
id: TASK-328
kind: task
title: "R-ATTACHINHERIT: attach inherits the task's analysis binding; legacyAttach cannot bypass a classed task"
status: cancelled
revision: 7
createdAt: 2026-12-15T14:23:23.960Z
updatedAt: 2026-12-16T10:52:07.485Z
acceptance:
  - text: "attaching to an existing task by `taskId` without repeating `analysisId`/`requirementIds` passes the analysis gate using the task's own binding: the gate receives the row's changeClass and reqIds and resolves the analysis record that holds those requirements (unique record → use it; ambiguous/missing → refusal naming the reason). Probe: create a task with changeClass L1 + reqIds [R-…], attach with taskId only → child starts and the gate used the row's classes"
    done: false
  - text: "`legacyAttach: true` is refused for a task whose row carries another class than L0/ops or non-empty reqIds; a task with no class and no reqIds still attaches via legacyAttach — named code and message says why"
    done: false
  - text: "update the proof script `scripts/lib/proofs/analysis-before-decomposition-sections-2.mjs` where it encodes the old escape (lines around 370-375) to the new expectation; tests in plugins/orchestrator/test/ cover inherit + refusal + legacy-allowed; `node --test plugins/orchestrator/test/*.test.mjs` and `plugins/analysis/test/*.test.mjs` pass; `node scripts/check-file-size.mjs` exit 0; repack changed plugins; NEVER touch :3080, :3081 or :3082; quote commands and exit codes; report SHORT ≤20 lines"
    done: false
boardId: task-mxosj92n-8iq1hb
nonScope: ["no taskboard schema change (row already has changeClass/reqIds)", "no edits outside the listed orchestrator/analysis files and their tests/proof", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: d8aee3c2-9502-4492-ab02-9d7847abe750
preset: backend
reqIds: [R-ATTACHINHERIT]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-delegate-phase-a.mjs, plugins/orchestrator/lib/orch-delegate-phase-b.mjs, plugins/orchestrator/lib/orch-delegate-schema.mjs, plugins/orchestrator/test/, plugins/analysis/lib/analysis-service-gates.mjs, plugins/analysis/test/, scripts/lib/proofs/analysis-before-decomposition-sections-2.mjs]
sessions:
  - sessionId: d8aee3c2-9502-4492-ab02-9d7847abe750
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T13:59:40.350Z
---

Fix the attach path (R-ATTACHINHERIT): delegating to an existing task by taskId no longer demands analysisId/requirementIds again — inherit the analysis binding from the task row (changeClass + reqIds, resolve the record holding those requirements in the analysis service); and narrow legacyAttach so it cannot bypass the analysis contour for a task that carries a class L1/L2 or requirements. Update the proof that encodes the old escape, add probes, keep files ≤500, repack, quote commands and exit codes. Short report.
