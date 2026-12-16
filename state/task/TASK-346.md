---
id: TASK-346
kind: task
title: "P3 (ARCH-PLANVIEW-1): plan item CRUD — /state create/reject with owner role and CAS + panel form"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:21:51.016Z
updatedAt: 2026-12-15T15:36:51.224Z
acceptance:
  - text: "`/state` ops for kind `plan`: create and reject (plus the existing edit/link) work with owner role and compare-and-set: a non-owner create leaves the status `proposed`; an owner create writes `approved`; edit requires `expectedRevision` and a stale revision is refused `revision_conflict`; reject sets status `rejected` with a reason (kept in the entity, e.g. body or field if P4 adds one) instead of deleting; tests in plugins/project-state/test/ cover these (owner/non-owner, CAS, reject); existing"
    done: false
  - text: "panel: plan screen has the CRUD controls — a create form (title, body, order, batchId, verification, completionCondition, stopReasons) that sends through /state, edit with the item revision, and Reject with a reason; the controls appear for the owner path (panel requests are human-origin) and are disabled/read-only where not allowed; panel tests pass and the client bundle is rebuilt"
    done: false
  - text: "tests: `node --test plugins/project-state/test/*.test.mjs` and `node --test plugins/project-state-panel/test/*.test.mjs` pass; `node plugins/project-state-panel/build-client.mjs` and `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 (new version quoted); also pack project-state if changed (version quoted); `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤25 lin"
    done: false
boardId: task-mxoun69j-zzbi7g
nonScope: ["no edits in plugins/state-feed/, plugins/analysis/, plugins/orchestrator/", "no new state entity/field beyond optional P4 reason only if needed", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: c20f1dab-3f01-4db5-ba85-9c7a5a40c976
preset: backend
reqIds: [R-PLANVIEW]
role: BACKEND
scope: [plugins/project-state/index.mjs, plugins/project-state/lib/plan-fields.mjs, plugins/project-state/lib/state-service-edit.mjs, plugins/project-state/test/, plugins/project-state-panel/src/plan.mjs, plugins/project-state-panel/src/store/commands.mjs, plugins/project-state-panel/test/, plugins/project-state-panel/client.js]
sessions:
  - sessionId: c20f1dab-3f01-4db5-ba85-9c7a5a40c976
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:09:10.481Z
---

Implement PLAN.md P3 — plan item CRUD (R-PLANVIEW, ARCH-PLANVIEW-1): add/complete /state ops for kind plan — create and reject with owner role and compare-and-set (non-owner create stays proposed, stale revision refused revision_conflict, reject with a reason instead of delete) — and the panel controls on the chronology screen: a create form (title, body, order, batchId, verification, completionCondition, stopReasons), edit with expectedRevision, Reject with reason. Tests for both sides, rebuild client, pack changed plugins, keep checks green. Never touch :3080/:3081/:3082. Short report.
