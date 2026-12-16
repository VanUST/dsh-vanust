---
id: TASK-334
kind: task
title: "R-LEGACYFIX: close attach class override (L-1), align class lists/ops (L-2, L-7), drop stale CRITIC (L-3), dead confirmSpec (L-4)"
status: cancelled
revision: 5
createdAt: 2026-12-15T14:43:52.261Z
updatedAt: 2026-12-15T14:58:48.517Z
acceptance:
  - text: "L-1: on attach an explicit `changeClass` can never be lighter than the row's class (nor may `ops`/`L0` skip the analysis gate for an L1/L2 row); a lighter explicit class is refused with a named code; probes cover L2 row + explicit L0 and ops at the delegation gate path"
    done: false
  - text: "L-2: delegate_task schema `changeClass` enum is derived from `CHANGE_CLASSES` (includes `ops`); L-3: stale `CRITIC` legacy references removed from the read-only/exempt lists and policy/README/tests (one acceptance seat: TESTER; no critic alias listed in exempt sets); L-4: `confirmSpec` removed from plugins/analysis/store.mjs destructure and returned object; L-7: every class-list message/README includes `ops` (analysis-check.mjs:157, analysis.mjs:23, README table) — one source for the list"
    done: false
  - text: "tests: `node --test plugins/orchestrator/test/*.test.mjs` and `plugins/analysis/test/*.test.mjs` pass; `node scripts/analysis-before-decomposition-proof.mjs` passes; `node scripts/check-file-size.mjs` exit 0; repack changed plugins (orchestrator, analysis); NEVER touch :3080/:3081/:3082; quote commands and exit codes; report SHORT ≤20 lines"
    done: false
boardId: task-mxotajey-c3kjka
nonScope: ["no edits in plugins/project-state-panel/, plugins/state-feed/, plugins/papers/", "no taskboard schema change", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 458478d6-e85e-485a-b9b7-e4172be81dd3
preset: backend
reqIds: [R-LEGACYFIX]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-delegate-phase-a.mjs, plugins/orchestrator/lib/orch-delegate-phase-b.mjs, plugins/orchestrator/lib/orch-delegate-schema.mjs, plugins/orchestrator/lib/orch-policy.mjs, plugins/orchestrator/lib/orch-roles.mjs, plugins/orchestrator/test/, plugins/analysis/lib/analysis-service-gates.mjs, plugins/analysis/lib/analysis-check.mjs, plugins/analysis/lib/analysis-core.mjs, plugins/analysis/analysis.mjs, plugins/analysis/store.mjs, plugins/analysis/README.md, plugins/analysis/test/, scripts/lib/proofs/analysis-before-decomposition-sections-2.mjs]
sessions:
  - sessionId: 458478d6-e85e-485a-b9b7-e4172be81dd3
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T14:32:33.164Z
---

Fix the non-panel REVIEWER findings (R-LEGACYFIX): L-1 — an explicit lighter changeClass (L0/ops) on attach must not bypass a classed row (refuse; row class wins); L-2 — delegate schema enum derived from CHANGE_CLASSES (includes ops); L-3 — remove stale CRITIC legacy references from exempt/read-only lists, policy, README and test; L-4 — remove dead confirmSpec from analysis/store.mjs; L-7 — class lists everywhere include ops from one source. Add probes, keep the suites/proof green, repack orchestrator and analysis, quote commands and exit codes. Short report.
