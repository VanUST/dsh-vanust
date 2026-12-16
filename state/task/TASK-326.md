---
id: TASK-326
kind: task
title: "Deploy: apply profile (panel 0.1.142 + repacked plugins) and run a test instance on a free port"
status: cancelled
revision: 7
createdAt: 2026-12-15T14:18:16.152Z
updatedAt: 2026-12-15T15:23:31.018Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted; `node scripts/kit-update.mjs --apply --port <free port>` exit code quoted; installed versions read from profiles/web/node_modules include @cc/dsh-project-state-panel 0.1.142 and @cc/dsh-analysis 0.1.86 (and list the other changed plugins)"
    done: false
  - text: "the :3080 listener pid is unchanged and still answers; the :3081 instance untouched; the new test instance (free port, own log/unit) answers HTTP 200 on its URL and its pid is named"
    done: false
  - text: "report SHORT ≤15 lines with the stand/port/versions and what the owner should open or restart himself"
    done: false
boardId: task-mxosdma9-ax8qsu
chore: true
choreReason: "Install the verified build (panel 0.1.142 with the owner's nine UI points + graph; analysis 0.1.86; the 12 repacked plugins from W10) and expose it on a separate test port without touching the owner's :3080 harness."
nonScope: ["do not stop, restart or signal the :3080 listener or the :3081 instance", "no source edits", "no commits", "never delete or move ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: kit-update --apply into the profile; fresh dsh web test instance on a free port"]
---

Install the current build into the profile WITHOUT touching the :3080 harness or the existing :3081 test instance, then bring up a fresh test instance on a free port (e.g. 3082) so the new panel 0.1.142 and the repacked plugins can be checked. The kit-update apply gate refuses under a running server; use the same trick as last time (`node scripts/kit-update.mjs --apply --port <free port>`), verify from outside: installed versions (project-state-panel 0.1.142, analysis 0.1.86, plus the 12 repacked plugins), :3080 pid unchanged and answering, the new test instance answering HTTP 200 with its own log/unit, and `node scripts/kit-update.mjs --check --json` state. Never stop, signal or restart the :3080 process; never delete anything under ~/.dsh.
