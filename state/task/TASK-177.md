---
id: TASK-177
kind: task
title: "Fix the reviewer findings: exports, cycles, duplicates, wrapper, style"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:16:22.919Z
updatedAt: 2026-12-14T12:10:47.386Z
acceptance:
  - text: "P1: `scripts/debt-revision.mjs` loads again — `plugins/analysis/analysis.mjs` re-exports `createService` and `analysisSchema`; every entry export missing vs HEAD is restored"
    done: false
  - text: "P2: no lib module imports back from its entry point in analysis, orchestrator or test-cases — the shared functions/policy move to a lib owner module and the entry re-exports; no new exception in check-boundaries"
    done: false
  - text: "P2: the panel `src/store.mjs` re-export wrapper is deleted after its 8 imports move to `./store/*.mjs`; `plugins/taskboard/lib/store.mjs` is ≤500 lines; the duplicated `humanFieldProblem` helpers have ONE owner and the duplicated `validWaiver` has ONE owner"
    done: false
  - text: "P2/P3 style: unused imports in analysis.mjs and panel styles.mjs removed, orphan JSDoc/duplicate block removed, imports at top, duplicate store import in service-storage.mjs merged"
    done: false
  - text: "the affected suites pass (taskboard 129, project-state 82, analysis 74, test-cases 99, panel 66, orchestrator 114/115 with the known fixture) and packaging is 25/25 after repacking"
    done: false
boardId: task-mxn6fzfu-u6lpmw
nonScope: ["no second pass on remaining >500 files", "no budget change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-LEAN]
role: BACKEND
scope: [plugins/analysis/, plugins/orchestrator/, plugins/test-cases/, plugins/project-state-panel/, plugins/taskboard/, plugins/host-kit/]
---

Apply the reviewer's findings to the extraction wave (verdict BLOCK): (P1) restore the lost exports of `plugins/analysis/analysis.mjs` — `createService` (from store.mjs) and `analysisSchema` (from lib/analysis-schema.mjs) — so `scripts/debt-revision.mjs` loads; (P2) remove every `lib → entry` cycle in analysis (4 files), orchestrator (6), test-cases (6): shared functions/policy move to a lib owner module and the entry re-exports them (the taskboard pattern from TASK-172); (P2) delete the panel `src/store.mjs` re-export wrapper after moving its 8 imports to `./store/*.mjs`; shrink `plugins/taskboard/lib/store.mjs` (517 lines) by one block; give the duplicated `humanFieldProblem`/`humanExplained`/`HUMAN_*` helpers ONE owner (host-kit is the shared library plugins already import) and the duplicated `validWaiver` ONE owner (where the acceptance rule lives, test-cases/lib); (P2/P3) remove the 25 unused imports and orphaned JSDoc/duplicate block in `analysis.mjs`, unused imports in panel `styles.mjs`, the duplicate store import in `service-storage.mjs`. Then run the six suites and prove the packaging 25/25 after repacking. Short report.
