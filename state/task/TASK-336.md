---
id: TASK-336
kind: task
title: "R-LEGACYFIX panel part: task start fields (L-5) + plan row duplication (L-8)"
status: cancelled
revision: 6
createdAt: 2026-12-15T14:51:59.729Z
updatedAt: 2026-12-15T15:07:32.097Z
acceptance:
  - text: "L-5 fixed: the panel no longer sends fields the taskboard does not have (`analysisId`, `analysisRev` in the task start request, src/store/commands.mjs:300-302); the request carries only schema-valid fields (work through the taskboard schema / the task's start op; if the board needs the class/req ids they come from the task row, not from new unknown fields); the generated client.js is rebuilt"
    done: false
  - text: "L-8 resolved by the boundary rule: the panel must not duplicate the core's plan-row rule (`planRequirementRow` at plugins/project-state-panel/src/plan.mjs:18 duplicates plugins/project-state/lib/views-plan-rows.mjs:337); read the panel boundary (panel reads state/views projections and records via services, owns no derivation) — take the rows from the plan projection (plan.json) or keep only a thin view helper that does not re-implement the core rule; state which and why in the report; if the pro"
    done: false
  - text: "tests: `node --test plugins/project-state-panel/test/*.test.mjs` passes (count), `node plugins/project-state-panel/build-client.mjs` exit 0, `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 with the new version quoted, `node scripts/check-boundaries.mjs --check` ok, `node scripts/check-file-size.mjs` quote (3 foreign files may be over baseline from sibling slots — name them, panel files must be fine); NEVER touch/stop :3080/:3081/:3082; quote commands and exit codes; repor"
    done: false
boardId: task-mxotkujg-vo36lk
nonScope: ["no edits outside the listed panel files", "no changes to the taskboard schema", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-LEGACYFIX]
role: BACKEND
scope: [plugins/project-state-panel/src/store/commands.mjs, plugins/project-state-panel/src/plan.mjs, plugins/project-state-panel/src/store/projection.mjs, plugins/project-state-panel/test/, plugins/project-state-panel/client.js]
---

Close the two panel findings from the REVIEWER audit (R-LEGACYFIX): L-5 — the task start request in the panel sends analysisId/analysisRev that the taskboard has no fields for; send only valid fields; L-8 — the panel's planRequirementRow duplicates the core plan-row rule; let the panel consume the plan projection rows (one owner) or keep only a thin view helper and name what the projection lacks. Rebuild client, pack panel, run tests/boundaries/file-size, quote commands and exit codes. Short report.
