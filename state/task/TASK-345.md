---
id: TASK-345
kind: task
title: "Deploy verified build to test instance: panel 0.147, project-state 0.70, state-feed 0.37, orchestrator 0.149, analysis 0.90, papers 0.1.9, p"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:21:48.170Z
updatedAt: 2026-12-16T08:20:37.101Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted; `node scripts/kit-update.mjs --apply --port <free>` exit code and summary quoted; installed versions read from profiles/web/node_modules include @cc/dsh-project-state-panel 0.147, @cc/dsh-project-state 0.70, @cc/dsh-state-feed 0.37, @cc/dsh-orchestrator 0.149, @cc/dsh-analysis 0.90, @cc/dsh-papers 0.1.9; installed profile config shows session-query-sqlite preparedSessionCacheSize: 32"
    done: false
  - text: "the :3080 listener pid is unchanged and still answers; the :3081 instance untouched; the :3082 test instance (restarted, own log/unit) answers HTTP 200 on its URL and its pid is named"
    done: false
  - text: "report SHORT ≤15 lines with stand/port/versions and the owner next step (open :3082 or restart :3080 himself)"
    done: false
boardId: task-mxoumq3b-v2gdg4
chore: true
choreReason: "Deploy the boundary-verified build (make verify 18/18, make test 225/225): plan projection v2 + chronology panel, state-feed fixes, legacy fixes, compact state injection and the session cache profile setting."
nonScope: ["do not stop, restart or signal the :3080 listener or the :3081 instance", "no source edits", "no commits", "never delete or move ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: kit-update --apply (free port) into the profile; restart the :3082 test instance to the new build"]
---

Apply the current profile and tarballs with `node scripts/kit-update.mjs --apply --port <free port>` (never stopping or signalling the :3080 harness or the :3081 instance — owner rule), then restart the test instance on :3082 (unit dsh-web-3082-1, or a fresh free port if that unit is gone) so it runs the new build, and prove from outside: installed versions (project-state-panel 0.147, project-state 0.70, state-feed 0.37, orchestrator 0.149, analysis 0.90, papers 0.1.9) read from profiles/web/node_modules, the installed profile config has session-query-sqlite preparedSessionCacheSize 32, the test instance answers HTTP 200 on its URL, and :3080 pid is unchanged and still answers. `node scripts/kit-update.mjs --check --json` after apply. Never delete anything under ~/.dsh; no source edits; no commit.
