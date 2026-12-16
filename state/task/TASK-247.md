---
id: TASK-247
kind: task
title: "ARCHITECT pass at plan completion: fit, cost, debt of the accepted rows"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:30:20.347Z
updatedAt: 2026-12-14T16:45:11.966Z
acceptance:
  - text: "one pass over the whole plan (PLAN.md, UX-PLAN.md) and the record (`docs/analysis/harness-workflow.json`, 24 requirements) with the architecture file (`docs/ARCHITECTURE.md`, 24570 B): does the document describe what the code now is (components, contracts, invariants; no stale statement about removed surfaces), does each accepted row fit the boundaries, is the cost acceptable (564 sources, ceiling 500, 394→564 measured, baseline regenerated, longest 500), what debt remains"
    done: false
  - text: "the remaining gaps named as debt with reason and owner: 6 quarantined proofs, browser/axe evidence for TEST-016/TEST-020, R-LEAN manual audit, 65 files without module-level doc block (W10-T3), 3.3 one-session-per-batch (waiting on a 1.4 baseline), requirement register drift (R-PLAN/R-CLOSE/R-PROSE texts vs built behaviour), owner-only draft confirmations pending, installed build behind the tree"
    done: false
  - text: "verdict: plan complete or not, with the smallest next action for each open item; read-only, no edits; report SHORT: ≤25 lines"
    done: false
boardId: task-mxnfik08-bdh2vu
chore: true
choreReason: "The plan's single ARCHITECT pass at plan completion (fit, cost and debt of the accepted rows); it reads and judges, changes no file and implements no requirement."
nonScope: ["no edits, no new design, no re-running gates", "no restart, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["plan completion architecture pass: read-only report"]
---

ARCHITECT pass at plan completion (PLAN.md + UX-PLAN.md): judge the fit, cost and debt of the accepted rows against `docs/ARCHITECTURE.md` (24570 B) and the built code — is the document truthful (components, contracts, invariants, the restored invariant rows), do the accepted rows fit the boundaries, is the cost acceptable (564 source files, ceiling 500, baseline regenerated), and what debt remains. Name each remaining gap as debt with reason and owner (6 quarantined proofs, browser/axe evidence, R-LEAN audit, 65 files without module doc block, 3.3 batch session, requirement text drift, owner draft confirmations, installed build behind tree) and give the smallest next action for each. Read-only report, ≤25 lines.
