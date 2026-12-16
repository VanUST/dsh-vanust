---
id: TASK-308
kind: task
title: "Deploy: install current tarballs and run the GUI at :3080 on the new build"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:03:57.449Z
updatedAt: 2026-12-15T13:13:22.606Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply is quoted; `--apply` exit code and its summary quoted"
    done: false
  - text: "the old server on port 3080 is stopped cleanly (name how you identified it), `dsh web` is started again on port 3080, and from outside the process `http://127.0.0.1:3080` answers 200 (quote the status line / response)"
    done: false
  - text: "after start `node scripts/kit-update.mjs --check --json` reports no drift, and the installed versions include analysis 0.1.81, project-state 0.1.68, project-state-panel 0.1.138, test-cases 0.1.89, orchestrator 0.1.144, delegation-brief 0.1.15, proof-guard 0.1.18; report SHORT: ≤20 lines with the stand, port, version it replaces and what is left running"
    done: false
boardId: task-mxopq4wp-guytoa
chore: true
choreReason: "Deployment of the verified batch build to the running GUI: kit-update --apply after green make verify 16/16 and make test 213/213."
nonScope: ["no source edits in the kit", "no commits", "never delete or move ~/.dsh data (sessions, storages, profiles beyond kit-update's own writes)"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: stop dsh web on port 3080, node scripts/kit-update.mjs --apply, start dsh web on port 3080"]
---

Install the current kit build into the profiles and bring the running GUI back on the same stand: stop the `dsh web` process that listens on http://127.0.0.1:3080, run `node scripts/kit-update.mjs --apply`, start `dsh web` again on port 3080 with the installed profile, then prove from outside: HTTP 200 on http://127.0.0.1:3080, `node scripts/kit-update.mjs --check --json` reports no drift, and quote the installed versions of the changed plugins. Do not delete anything under ~/.dsh.
