---
id: TASK-370
kind: task
title: "Deploy taskboard 0.154 to profile + restart :3082 test instance"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:40:34.643Z
updatedAt: 2026-12-16T08:56:40.487Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted (expect drift: taskboard 0.154); `node scripts/kit-update.mjs --apply --port <free port not 3080/3081/3082>` exit code and summary quoted; installed taskboard reads 0.154 from profiles/web/node_modules; nothing else regressed (other versions unchanged)"
    done: false
  - text: "the :3082 test instance restarted (own unit) runs the new build and answers HTTP 200; unit/pid/log named; :3080 and :3081 pids unchanged and still answering"
    done: false
  - text: "`node scripts/kit-update.mjs --check --json` after apply quoted (drift state: installed matches kit; running :3082 matches; note that :3080 runs the owner's previous build until the owner restarts it); NEVER touch/stop/restart :3080 or :3081; never delete ~/.dsh data; no commit; SHORT report ≤12 lines"
    done: false
boardId: task-mxpvr3cb-id9lum
chore: true
choreReason: "Boundary is green (make verify 18/18, make test 231/231, 0 quarantined); only plugins/taskboard 0.154 is packed and not installed; deploy it to the profile and restart the :3082 test instance."
nonScope: ["do not stop/restart/signal :3080 or :3081", "no source edits, no commit", "never print secrets/tokens; never delete ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: kit-update --apply (free port) for taskboard 0.154; restart :3082 test instance"]
---

Apply the boundary-verified profile change — install plugins/taskboard 0.154 via `node scripts/kit-update.mjs --apply --port <free>` — and restart the :3082 test instance to the new build, proving versions and HTTP 200 from outside. Never touch :3080/:3081. Short report.
