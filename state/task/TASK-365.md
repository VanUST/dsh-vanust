---
id: TASK-365
kind: task
title: "Deploy profile to :3082 test instance + diagnose Hindsight daemon (18888 refused)"
status: cancelled
revision: 9
createdAt: 2026-12-16T08:20:36.328Z
updatedAt: 2026-12-16T08:40:35.620Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted; `node scripts/kit-update.mjs --apply --port <free port not 3080/3081/3082>` exit code and summary quoted; installed versions read from profiles/web/node_modules include project-state 0.74, project-state-panel 0.150, state-feed 0.39, orchestrator 0.152, analysis 0.92, taskboard 0.153, test-cases 0.92, papers 0.11, presentation 0.2.8, delegation-brief 0.18; installed profile has session-query-sqlite preparedSessionCacheSize 32 and t"
    done: false
  - text: "the :3082 test instance restarted (or a fresh free port if its unit is gone) runs the new build and answers HTTP 200; its unit/pid/log named; the :3080 listener pid is unchanged and still answers; :3081 untouched"
    done: false
  - text: "Hindsight diagnosis (after the deploy, read-only except starting its daemon): the tool `hindsight_list_pages` answers ECONNREFUSED 127.0.0.1:18888 — read ~/.hindsight/coding-agent.json (NEVER print apiToken or any secret — name keys only), the logs under ~/.hindsight/coding-agents-logs/ (plugin.log/diag.jsonl tail), determine serverMode/apiPort and whether the local daemon is running, why it is down, and start it only if it is a local daemon configured to run (name the exact command and where it"
    done: false
  - text: "report SHORT ≤20 lines: versions, ports, :3080 pid, hindsight state + next step"
    done: false
boardId: task-mxpv1gbh-1ceeb5
chore: true
choreReason: "Deploy the accumulated verified build to the test instance and diagnose the Hindsight daemon (owner reported memory not working; port 18888 refused)."
nonScope: ["do not touch :3080/:3081/:3082 or ~/.dsh", "no workspace edits", "never print secrets"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["Hindsight machine service repair: hindsight-memory.service unit, ~/.hindsight/start-coding-agent.sh (backup first)"]
---

Apply the accumulated profile with `node scripts/kit-update.mjs --apply --port <free>` (never touching :3080/:3081), restart the :3082 test instance to the new build and prove installed versions + HTTP 200 from outside; then diagnose Hindsight: its daemon on 127.0.0.1:18888 refuses connection — read config/logs without printing secrets, find the cause, start the local daemon if that is the configured safe action, verify HTTP, or report the exact owner command. Short report.
