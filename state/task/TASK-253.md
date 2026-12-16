---
id: TASK-253
kind: task
title: "Un-quarantine three checks: architect-consult-gate, analysis-before-decomposition-proof, panel-proof-return"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:10:06.935Z
updatedAt: 2026-12-14T16:20:50.837Z
acceptance:
  - text: "`plugins/orchestrator/test/architect-consult-gate.test.mjs` passes without the missing workspace fixture: the fixture builds its own temp project with a live Analysis Record holding an `ARCH-` decision (temp dir, cleaned up) and asserts both the consult refusal and the pass as designed; `node --test plugins/orchestrator/test/architect-consult-gate.test.mjs` exit 0"
    done: false
  - text: "`scripts/analysis-before-decomposition-proof.mjs` rewritten for the current Analysis Record (no reference to the removed docs/analysis/schema-proof.json); runs exit 0"
    done: false
  - text: "`plugins/project-state/test/panel-proof-return.test.mjs` matches the current panel contract and passes (`node --test ...` exit 0); if it reveals a real panel defect, fix the panel source, rebuild the client, repack"
    done: false
  - text: "remove only the entries whose check passes from TEST_QUARANTINE in plugins/project-state/lib/views-data.mjs; `node scripts/check-file-size.mjs` exit 0; affected suites pass; quote commands/exit codes; report SHORT: ≤18 lines"
    done: false
boardId: task-mxngxjo8-h8lqji
nonScope: ["no edits to the other three checks or their proofs", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CHECK]
role: BACKEND
scope: [plugins/orchestrator/test/architect-consult-gate.test.mjs, scripts/analysis-before-decomposition-proof.mjs, plugins/project-state/test/panel-proof-return.test.mjs, plugins/project-state/lib/views-data.mjs, plugins/project-state/src/, plugins/project-state-panel/src/]
---

Return three quarantined checks to the suite, one at a time, only after each passes: (1) plugins/orchestrator/test/architect-consult-gate.test.mjs — make the fixture build its own temp project with a live Analysis Record holding an ARCH- decision instead of expecting docs/analysis/architect-gate-and-plan-view.json in the workspace, then prove it; (2) scripts/analysis-before-decomposition-proof.mjs — rewrite for the current record (docs/analysis/harness-workflow.json); the removed schema-proof.json must not be referenced; (3) plugins/project-state/test/panel-proof-return.test.mjs — align with the current panel contract; if a real panel defect shows, fix the panel source, rebuild the client, repack. Remove an entry from TEST_QUARANTINE (plugins/project-state/lib/views-data.mjs) only when its check passes here; quote every command and exit code. Short report.
