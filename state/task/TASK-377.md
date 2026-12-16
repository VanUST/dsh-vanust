---
id: TASK-377
kind: task
title: "P6 upkeep: PLAN.md after P3/P5 wave + proof-pack blocker"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:49:30.617Z
updatedAt: 2026-12-16T09:01:03.508Z
acceptance:
  - text: "PLAN.md 'What is done' table updated with the new evidence from this wave: P3 plan item CRUD (plugins/project-state /state create/reject with owner role and CAS; panel PlanItemCrud form; tests plan-command.test.mjs; TEST-037 verified), P5 (analysis 0.1.93: analysis-document-intake commit sets draft:false + source.by owner, record stays ready; architect-answer fixture tests zero unrecognized; TEST-038 verified; docs/GUIDE row + TERMINOLOGY «Приём требования»), Z3 scope budget done (S1 taskboard 0"
    done: false
  - text: "PLAN.md 'Remaining work' marks P1, P2, P3 DONE with their evidence; P4 marked not needed (reason stays in body per P3); P5 marked DONE; P6 stays open (this upkeep); add a short status note: proof pack blocked — attempt to record proofRuns refused (evidence_drift for cases changed since run; case tasks not traced to requirement; SELF_AUTHORED/SELF_RUN; requirement basis is proposal without owner confirmation → authority_approval_required); record 46 requirements, 2 proven; 40 verified cases in th"
    done: false
  - text: "PLAN.md 'Leftovers from the earlier programme' rows are updated to DONE/CLOSED with evidence where they were finished this week (G1–G3 done; Z3 done; 3.3 done; data repair done except 290 reasonless cancels reported not invented; B-41 done; inline-doc baseline 0; proving OPEN with the blocker; GUIDE line done); no stale row survives"
    done: false
  - text: "only PLAN.md edited; `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpw2sq4-57cp0y
nonScope: ["no edits outside PLAN.md", "no registration of PLAN.md in docs/INDEX", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DOCTRUTH]
role: BACKEND
scope: [PLAN.md]
---

P6 upkeep: update PLAN.md after this wave — the 'What is done' table with evidence (P3 CRUD + TEST-037, P5 intake + analysis 0.93 + TEST-038 + GUIDE row, Z3 scope budget S1-S3 + TEST-035/036, chain 60 modules, inline-docs baseline 0, B-41, 3.3, R-COMPACT, data repair, Hindsight), mark P1-P3/P5 DONE (P4 not needed, P6 open), update the leftovers rows, and state the proof-pack blocker (owner confirmation of requirement bases, tester re-runs, proofRuns with traced task). PLAN.md only. Short report.
