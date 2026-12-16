---
id: TASK-322
kind: task
title: "W10-T2/T3: inline-doc gate in make verify with ratchet + module blocks for missing modules (outside the panel)"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:59:45.986Z
updatedAt: 2026-12-15T14:23:27.064Z
acceptance:
  - text: "the inline-doc check is wired into `make verify` (a check target) with a frozen ratchet: the currently compliant modules pass, a module without the module-level block fails only when it is new or was compliant before; the baseline file is committed in the repo like the file-size baseline and is not hand-edited by this task beyond the measured list"
    done: false
  - text: "the module-level four-field block (PURPOSE/INPUTS/OUTPUTS/KEYWORDS — owner plugins/outline/outline.mjs PURPOSE_SECTIONS, check scripts/check-inline-docs.mjs) is added to every missing module under the allowed scope (all plugins except plugins/project-state-panel/, plus scripts/); the check reports 0 missing outside the panel"
    done: false
  - text: "gates: `node scripts/check-inline-docs.mjs` exit 0 with the ratchet; `make verify` exit 0; `node scripts/check-file-size.mjs` exit 0 (do not exceed 500 lines; only comments added or existing lines replaced); `node --test plugins/outline/test/*.test.mjs` and the tests that check module blocks pass; quote commands and exit codes; NEVER touch/stop the :3080 harness; report SHORT ≤20 lines naming the files touched count and any module deferred with the reason"
    done: false
boardId: task-mxorpywo-k11m0h
nonScope: ["no edits in plugins/project-state-panel/ (TASK-321 active)", "no behaviour changes in modules beyond the doc block comments", "no restart or stop of :3080, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-INLINE]
role: BACKEND
scope: [scripts/, Makefile, plugins/analysis/, plugins/project-state/, plugins/test-cases/, plugins/taskboard/, plugins/orchestrator/, plugins/state-feed/, plugins/delegation-brief/, plugins/proof-guard/, plugins/host-kit/, plugins/outline/, plugins/papers/, plugins/presentation/, plugins/designmap/, plugins/skills/, plugins/role-model/]
---

Finish PLAN W10-T2 and W10-T3 (Y-C1): wire the existing inline-doc check `scripts/check-inline-docs.mjs` into `make verify` with a frozen ratchet (baseline of currently missing modules; a new or changed module without the four-field block fails), and add the module-level PURPOSE/INPUTS/OUTPUTS/KEYWORDS block to every missing module outside plugins/project-state-panel/ (that directory is being edited by TASK-321 — leave its modules for a follow-up). Run the checks and quote exit codes. Short report.
