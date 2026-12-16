---
id: TASK-288
kind: task
title: "R-PLAN: plan ledger entity (kind plan) per ARCH-PLAN-1 + architect design"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:57:52.302Z
updatedAt: 2026-12-15T12:19:34.767Z
acceptance:
  - text: "kind `plan` exists in the state journal: KINDS/DIRS/ID_PATTERN/KIND_BY_PREFIX include it; entity files live at state/plan/PLAN-nnn.md with stable identity; journal replay and merge handle plan entities (a collision loses no item; two projections from the same input are byte-identical)"
    done: false
  - text: "authorship: the architect role proposes a plan item (draft/proposal), the owner confirms it by revision and only the owner changes text, order and links; a write from a foreign role is refused with a named code; the plan projection joins approved items to requirements, cases and tasks (and does not show the word 'initiative' to the user)"
    done: false
  - text: "tests: a new probe covers propose → owner confirm → foreign edit refused → reload/replay → projection join; existing suites pass; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` exit 0 after repack; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxond07n-4sb8xp
nonScope: ["no panel edits (UX slot active)", "no rename of machine JSON keys or the analysis record filename", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PLAN]
role: BACKEND
scope: [plugins/project-state/lib/state-base.mjs, plugins/project-state/lib/state-model.mjs, plugins/project-state/lib/state-files.mjs, plugins/project-state/lib/state-service-entities.mjs, plugins/project-state/lib/state-service-reads.mjs, plugins/project-state/lib/state-service-views.mjs, plugins/project-state/lib/state-service-edit.mjs, plugins/project-state/lib/state-service-link.mjs, plugins/project-state/lib/merge.mjs, plugins/project-state/lib/views-plan-rows.mjs, plugins/project-state/lib/views-plan-render.mjs, plugins/project-state/lib/views.mjs, plugins/project-state/lib/views-data.mjs, plugins/project-state/lib/core.mjs, plugins/project-state/lib/format.mjs, plugins/project-state/test/plan-entity.test.mjs]
---

Implement the plan ledger entity (R-PLAN, ARCH-PLAN-1 + the architect's design in the TASK-274 note): kind `plan` in the state journal with its directories, id pattern, prefix map, replay and merge; files state/plan/PLAN-nnn.md with stable identity; the architect role proposes, the owner confirms by revision and alone edits text, order and links; a write from a foreign role is refused; the plan projection joins approved items to requirements, cases and tasks and two projections over unchanged input are byte-identical. Add probes, keep files ≤500 lines, repack project-state, quote commands and exit codes. Short report.
