---
id: TASK-332
kind: task
title: "Cleanup: remove accumulated PNG frames from the repository root"
status: cancelled
revision: 7
createdAt: 2026-12-15T14:33:34.311Z
updatedAt: 2026-12-15T14:51:30.579Z
acceptance:
  - text: "list every `.png` file directly in the repository root (not inside subdirectories) with its size; grep the repository (docs, scripts, tests, plugins, PLAN.md, UX-PLAN.md, README.md, AGENTS.md) for each basename to prove none is referenced; delete ONLY the root-level `.png` files, using literal paths (no wildcards against $HOME, never touch anything outside the repo root, never touch ~/.dsh); report count deleted and any skipped because referenced"
    done: false
  - text: "after cleanup: root has no `.png` files left (or only referenced ones, named); `node scripts/check-documentation.mjs` exit 0; `make verify` exit 0 is not required (no code changed) but check-portability/file-size stay green; never touch/stop :3080, :3081 or :3082; no commit; report SHORT ≤12 lines"
    done: false
boardId: task-mxosw94i-05uhmt
chore: true
choreReason: "Owner asked to clean the repository root of accumulated screenshot frames (PNG files at the repo root from earlier visual work)."
nonScope: ["no code edits", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: ["cleanup: remove root-level PNG screenshot files from the repository root"]
---

Clean the repository root of accumulated screenshot frames: list every `.png` directly in the repository root, verify none is referenced by the repo, delete exactly those literal files, and report the count and anything skipped. Never touch ~/.dsh or subdirectories; no restart; no commit.
