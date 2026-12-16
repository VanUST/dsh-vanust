---
id: TASK-379
kind: task
title: "Deploy analysis 0.93 to profile + restart :3082 test instance"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:56:39.687Z
updatedAt: 2026-12-16T10:19:38.868Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted (expect drift: analysis 0.93); `node scripts/kit-update.mjs --apply --port <free port not 3080/3081/3082>` exit code and summary quoted; installed analysis reads 0.93; other versions unchanged"
    done: false
  - text: "the :3082 test instance restarted (own unit) runs the new build and answers HTTP 200; unit/pid/log named; :3080 pid and :3081 pid unchanged and still answering"
    done: false
  - text: "`node scripts/kit-update.mjs --check --json` after apply and `node scripts/check-drift.mjs` quoted — name exactly what remains: running :3080 still holds taskboard 0.154?/0.153 until the owner restarts it; do NOT restart :3080/:3081; NEVER delete ~/.dsh data; no commit; SHORT report ≤12 lines"
    done: false
boardId: task-mxpwbz32-cpxvto
chore: true
choreReason: "Boundary test-all 234/234 green and 17/18 verify checks green; analysis 0.93 is packed and not installed; deploy it to the profile and restart the :3082 test instance, leaving :3080/:3081 to the owner."
nonScope: ["do not stop/restart/signal :3080 or :3081", "no source edits, no commit", "never print secrets/tokens; never delete ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: kit-update --apply (free port) for analysis 0.93; restart :3082 test instance"]
---

Apply the boundary-verified profile change — install plugins/analysis 0.93 via `node scripts/kit-update.mjs --apply --port <free>` — and restart the :3082 test instance to the new build, proving versions and HTTP 200 from outside; report what check-drift says afterwards (the owner's :3080 still needs a restart to pick up taskboard 0.154/analysis 0.93). Never touch :3080/:3081. Short report.
