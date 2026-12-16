---
id: TASK-211
kind: task
title: "Docs after R-MODEL: flash-guard row disabled, route rule owner"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:45:40.410Z
updatedAt: 2026-12-14T13:26:19.382Z
acceptance:
  - text: "`rules/DEPLOYMENT.md` and `README.md` describe the flash-guard profile row as disabled (the row is `disabled: true` in `profile/cordis.patch.yml`) and state that the route decision lives with the orchestrator's route owner; no line still presents flash-guard as active"
    done: false
  - text: "`node scripts/check-documentation.mjs` exits 0; no other document edited for style; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxn9mhki-2vgjpj
nonScope: ["no code, inventory or profile edit", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-MODEL]
role: DOCS
scope: [rules/DEPLOYMENT.md, README.md]
---

Bring the documentation in line with R-MODEL: `rules/DEPLOYMENT.md` and `README.md` still describe `flash-guard` as an enabled route gate, but the profile row is now `disabled: true` and the route rule lives only in the orchestrator's route owner (`childRouteFor` accepts any complete provider/model pair). Correct those statements, keep every other fact, and quote `node scripts/check-documentation.mjs` with its exit code.
