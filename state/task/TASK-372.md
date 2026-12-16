---
id: TASK-372
kind: task
title: "P3 acceptance case (R-PLANVIEW): plan item CRUD /state + panel form"
status: cancelled
revision: 7
createdAt: 2026-12-16T08:43:11.190Z
updatedAt: 2026-12-16T08:47:44.790Z
acceptance:
  - text: "independent acceptance case for R-PLANVIEW P3 (plan item CRUD): a real test under tests/cases/ (e.g. tests/cases/plan-item-crud.test.mjs) plus a case record under docs/cases via case library, naming requirement R-PLANVIEW and the declared criterion ids it covers (read the record's R-PLANVIEW acceptance; if the task CRUD behavior is covered by an existing criterion name it exactly, otherwise record criterionId it proves and note which acceptance sentence), with surface files and a measured run re"
    done: false
  - text: "observed RED on a wrong product (a disposable copy/clone where plan create/reject is absent or broken — e.g. the old tree before the plan entity, or a copy with the /state plan branch removed) then GREEN on the current tree: `node --test tests/cases/plan-item-crud.test.mjs` exit 0, quote test count and metrics"
    done: false
  - text: "scenarios: owner create writes approved; non-owner (architect role) create stays proposed; edit with expectedRevision succeeds and a stale revision is refused revision_conflict; reject sets rejected with the reason kept (in body) and does not delete the item; panel form PlanItemCrud exists with create/edit/reject fields and is read-only without command transport (drive public panel exports as the existing panel tests do; do not assert source text)"
    done: false
  - text: "NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits (tests/cases + docs/cases only; report a real defect to BACKEND); quote commands, outputs, exit codes; SHORT report ≤25 lines with caseId, runId, covered criteria"
    done: false
boardId: task-mxpvumkp-987kmh
chore: true
choreReason: "Independent acceptance case for PLAN.md P3 (R-PLANVIEW, ARCH-PLANVIEW-1): plan item CRUD in /state and the panel; P3 implementation exists from earlier partial work and needs its measured case."
nonScope: ["no product edits in plugins/", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-PLANVIEW]
role: TESTER
scope: [tests/cases/, docs/cases/]
---

Write and run the independent acceptance case for P3 (R-PLANVIEW): plan item CRUD in /state (owner approved, architect proposed, CAS edit, stale revision conflict, reject with reason in body) and the panel form (PlanItemCrud fields, edit revision, Reject reason, read-only without transport). Observed red on a disposable wrong product then green on the current tree; record the case with criteria/surfaces/run. Tests/cases and docs/cases only. Short report.
