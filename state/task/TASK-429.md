---
id: TASK-429
kind: task
title: "DEVOPS: apply project-state 0.1.76 + analysis 0.1.95, restart only :3082"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:55:51.059Z
updatedAt: 2026-12-16T12:06:57.478Z
acceptance:
  - text: "apply the newly packed plugins to the installed profile via `node scripts/kit-update.mjs --apply --port <free>` (use 3084 or another free port; check `--check --json` first: expect project-state 0.1.76 and analysis 0.1.95 in the plan) and report the apply output; confirm the installed profile has @cc/dsh-project-state 0.1.76 and @cc/dsh-analysis 0.1.95"
    done: false
  - text: "restart ONLY the test instance :3082 (current unit dsh-web-3082-6, pid 1790267) with the applied build and verify HTTP 200 as before; verify check-drift (`node scripts/check-drift.mjs`) exit 0 and quote; NEVER touch/stop/signal :3080 (owner restarts it himself: plain `dsh web`) or :3081; no commit; never print secrets"
    done: false
  - text: "report SHORT ≤12 lines: applied versions, :3082 unit/pid/HTTP, check-drift, note that :3080 needs the owner's restart to load 0.1.76/0.1.95"
    done: false
boardId: task-mxq2qdje-pt6n1w
chore: true
choreReason: "project-state 0.1.76 (published ccProjectState.completionContext) and analysis 0.1.95 are repacked; apply them to the installed profile and restart only the :3082 test instance; the owner restarts :3080 with dsh web himself."
nonScope: ["no restart/stop :3080 or :3081", "no source edits, no commit, no secrets printed"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["apply project-state 0.1.76 + analysis 0.1.95 to profile, restart :3082 only, check drift"]
---

Apply the packed project-state 0.1.76 and analysis 0.1.95 to the installed profile via kit-update --apply --port <free>, restart only the :3082 test instance and verify HTTP 200; report versions and drift; :3080 untouched (owner restarts it). Short report.
