---
id: TASK-136
kind: task
title: "Block C checks (C1-C4) and Block E traps (E1-E2)"
status: done
revision: 6
createdAt: 2026-12-14T09:37:36.404Z
updatedAt: 2026-12-14T10:00:05.058Z
acceptance:
  - text: "C2: the four orchestrator tools registered outside the allow row are named, removed or denied at registration, and `node scripts/context-budget.mjs` reports the orchestrator within `tools: 51`"
    done: false
  - text: "C3: `node scripts/schema-lint.mjs` exits 0 — `analysis_upsert` schema within budget; the architect `schemaBytes` budget measured at or below 20000"
    done: false
  - text: "C4: `scripts/context-bounds-proof.mjs` measures a fresh request header instead of counting 45 rows; its run is quoted"
    done: false
  - text: "E1: a manifest version bump (repack, restore) no longer demands an Analysis Record — a test shows it; the ops class exists in the class rule"
    done: false
  - text: "E2: the wrong-product check compares `surfaceHashOf` of the two trees, not HEADs; a test shows an uncommitted fix passes it"
    done: false
  - text: "C1: the panel intake is verified working after the restart; if verified, `scripts/owner-basis.mjs` is deleted and `check-boundaries` no longer reports I-ONE-WRITER; if not verified, the script stays and the finding is reported"
    done: false
boardId: task-mxn2x1ln-dm9o2l
nonScope: ["Block D persona budget and E3 README:80 (docs role)", "no restart, no install", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-HOST, R-LEAN, R-PACK]
role: BACKEND
scope: [scripts/owner-basis.mjs, scripts/context-bounds-proof.mjs, scripts/context-budget.mjs, scripts/schema-lint.mjs, plugins/analysis/, plugins/test-cases/, plugins/orchestrator/orchestrator.mjs, scripts/class-close]
---

Execute the reviewer's Blocks C and E (E1, E2) from PLAN.md section 'Reviewer order, 2026-12-14 — Blocks A–E'. C2: enumerate the orchestrator's registered tools, diff against `families.orchestrator.allow`, remove the four registered-but-ungranted tools; do not raise the budget. C3: shrink the `analysis_upsert` description and property prose (it feeds both `schema-lint` 1746 B and the architect's schemaBytes 33411 against 20000) until `schema-lint` exits 0 and the architect budget is met. C4: `scripts/context-bounds-proof.mjs:319-330` counts 45 rows; make it measure the fresh request header instead (same change as C2/C3). E1: an ops class — a manifest version bump (repack, restore) is not a contract change and stops demanding an Analysis Record. E2: the wrong-product check compares the trees' `surfaceHashOf` instead of HEADs, so an uncommitted fix is still a wrong product. C1: verify the panel intake works now that the build was restarted; if verified, delete `scripts/owner-basis.mjs` (a second owner door beside the panel); if not, report. Quote every gate with its exit code; run the touched suites as background jobs.
