---
id: TASK-371
kind: task
title: "P3 (ARCH-PLANVIEW-1): plan item CRUD — /state create/reject with owner role and CAS + panel form"
status: cancelled
revision: 8
createdAt: 2026-12-16T08:40:35.866Z
updatedAt: 2026-12-16T09:50:36.970Z
acceptance:
  - text: "`/state` ops for kind `plan`: create and reject (plus existing edit/link) work with owner role and compare-and-set: a non-owner create leaves the status `proposed`; an owner create writes `approved`; edit requires `expectedRevision` and a stale revision is refused `revision_conflict`; reject sets status `rejected` with a reason (body or field) instead of deleting; journal preserved; tests in plugins/project-state/test/ cover owner/non-owner, CAS and reject; existing tests stay green"
    done: false
  - text: "panel: the plan screen has the CRUD controls on the chronology screen — a create form (title, body, order, batchId, verification, completionCondition, stopReasons) sending through /state, edit with the item revision, Reject with reason; controls are available on the human-origin panel path and read-only where not allowed; panel tests pass and client bundle rebuilt; inspect current plan.mjs/commands.mjs/panel 0.150 first — some earlier partial work may exist, complete it rather than duplicating"
    done: false
  - text: "tests: `node --test plugins/project-state/test/*.test.mjs` and `node --test plugins/project-state-panel/test/*.test.mjs` pass; `node plugins/project-state-panel/build-client.mjs` exit 0; `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 and pack project-state if changed (new versions quoted); `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` 25/25 exit 0; `node scripts/check-chain.mjs` exit 0; `node scripts/check-inline-docs.mjs` exit 0; NEVER"
    done: false
boardId: task-mxpvrb8m-89cvqf
nonScope: ["no edits in plugins/state-feed/, plugins/analysis/, plugins/orchestrator/, plugins/taskboard/", "no new state entity/field beyond optional P4 reason only if needed", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PLANVIEW]
role: BACKEND
scope: [plugins/project-state/index.mjs, plugins/project-state/lib/plan-fields.mjs, plugins/project-state/lib/state-service-edit.mjs, plugins/project-state/test/, plugins/project-state-panel/src/plan.mjs, plugins/project-state-panel/src/store/commands.mjs, plugins/project-state-panel/test/, plugins/project-state-panel/client.js]
---

Resume new plan P3 (ARCH-PLANVIEW-1, R-PLANVIEW): plan item CRUD — /state ops create and reject for kind plan with owner role and compare-and-set (non-owner create stays proposed, stale revision refused revision_conflict, reject with a reason instead of delete) and the panel controls on the chronology screen (create form: title/body/order/batchId/verification/completionCondition/stopReasons, edit with expectedRevision, Reject with reason). Inspect for partial earlier work first. Tests, rebuild client, pack, checks. Never touch :3080/:3081/:3082. Short report.
