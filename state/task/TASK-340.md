---
id: TASK-340
kind: task
title: "P1 (ARCH-PLANVIEW-1): plan projection v2 — proposed items, groups, anchor, many-to-many links"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:07:29.453Z
updatedAt: 2026-12-15T15:17:04.735Z
acceptance:
  - text: "`state/views/plan.json` (schemaVersion 2) emits `items[]` for status `approved` AND `proposed` (rejected absent, counted in `counts.rejected`); each item carries {id,title,order,status,source,recordId,itemId,counts,requirements,cases,tasks} + planned, batchId, verification, completionCondition, stopReasons, createdAt, updatedAt; requirement rows {id,reqId,recordId,itemId,title,status,criteria}; case rows {id,reqId,status}; task rows {id,title,status}"
    done: false
  - text: "`groups[]` = [{batchId, order, items:[PLAN-nnn]}] in chronology order (batchId ascending by smallest order; empty batch = own position group); `anchor` = {planId, order} — first approved item with at least one linked task in open|active|review|blocked, else last approved, else null (derived, not stored); `counts` adds approved, proposed, rejected; `initiatives` fallback keeps shape; `plan.md` and `state/views/plan.yaml` render the same items/groups"
    done: false
  - text: "many-to-many links: a requirement appears under every item that links it via `links[]` (the mirror recordId#itemId is a fallback only when no req link exists and itemId names a requirement); one requirement linked by two items appears under both; two runs on the same input are byte-identical; a proposed item present, a rejected item absent"
    done: false
  - text: "tests: `node --test plugins/project-state/test/*.test.mjs` passes (count), specifically views-plan/views; `node scripts/check-file-size.mjs` exit 0; repack project-state (new version quoted); NEVER touch :3080/:3081/:3082; no kit-update on live; no commit; quote commands and exit codes; report SHORT ≤25 lines naming files and the exact JSON shape changes"
    done: false
boardId: task-mxou4qyv-r0w956
nonScope: ["no edits in plugins/project-state-panel/ (P2 parallel task)", "no new state fields or entity/merge/journal change", "no regeneration of the live workspace views; no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3351fbbc-5ddc-4aa6-b890-544e1258571e
preset: backend
reqIds: [R-PLANVIEW]
role: BACKEND
scope: [plugins/project-state/lib/views-data.mjs, plugins/project-state/lib/views-plan-rows.mjs, plugins/project-state/lib/views-plan-render.mjs, plugins/project-state/lib/views.mjs, plugins/project-state/test/]
sessions:
  - sessionId: 3351fbbc-5ddc-4aa6-b890-544e1258571e
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T14:51:41.149Z
---

Implement PLAN.md P1 — plan projection v2 in the state core (R-PLANVIEW, ARCH-PLANVIEW-1): planItemRows/planProjection emit approved and proposed items with the listed fields, groups by batchId, anchor, counts (approved/proposed/rejected), link-based many-to-many requirement join (mirror fallback only), schemaVersion 2, with plan.md and state/views/plan.yaml rendering the same model. Add/update tests (proposed present, rejected absent, requirement linked by two items under both, byte-identical rerun, one model across outputs). Repack project-state, quote commands and exit codes. Short report.
