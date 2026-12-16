---
id: TASK-315
kind: task
title: "Deploy without touching :3080: apply profile (panel 0.1.139, analysis 0.1.84) + optional test instance on another port"
status: cancelled
revision: 5
createdAt: 2026-12-15T13:35:02.590Z
updatedAt: 2026-12-15T14:18:16.459Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before and after apply quoted; `--apply` exit code quoted; installed versions read from profiles/web/node_modules: @cc/dsh-project-state-panel 0.1.139 and @cc/dsh-analysis 0.1.84"
    done: false
  - text: "the :3080 listener pid before and after is the same process (untouched); :3080 still answers"
    done: false
  - text: "if a second instance is possible: started on another port (e.g. 3081) with its own log/unit, HTTP 200 on its URL quoted, and its pid named; if not possible or it would risk :3080, say so plainly and stop there; report SHORT ≤15 lines with what the owner should do next (restart :3080 himself, or open the test URL)"
    done: false
boardId: task-mxoqu5ln-6fmwq6
chore: true
choreReason: "Install the verified panel 0.1.139 and analysis 0.1.84 tarballs into the profile without touching the running harness, and optionally bring up a separate test instance on another port."
nonScope: ["do not stop, restart or signal the :3080 listener", "no source edits", "no commits", "never delete or move ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: kit-update --apply into the profile; optional separate dsh web instance on port 3081"]
---

Install the two new tarballs into the profile with `node scripts/kit-update.mjs --apply` WITHOUT stopping or restarting the running :3080 harness (owner rule: only the owner restarts it). Then, if `dsh web` accepts another port cleanly, start a separate test instance on port 3081 (own log, own unit) for the owner to try the fixed Confirm-ready button, and verify from outside: installed versions in profiles/web/node_modules are project-state-panel 0.1.139 and analysis 0.1.84, the :3080 listener pid is unchanged, the :3081 instance answers HTTP on its URL if started, and `node scripts/kit-update.mjs --check --json` reports the expected state (behind until the owner restarts). Never kill the :3080 process; never delete anything under ~/.dsh.
