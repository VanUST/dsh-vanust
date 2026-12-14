---
id: TASK-013
kind: task
title: "Second deployment on 3081 with the W1 analysis plugin"
status: done
revision: 7
createdAt: 2026-12-10T15:50:52.777Z
updatedAt: 2026-12-10T17:48:38.262Z
boardId: task-mxhqhqi2-a2j1t7
chore: true
choreReason: "The owner cannot interrupt the live server and the deployed plugin cannot read the W1 record, so the analysis gate blocks every directory-scoped delegation; this build proves the new plugin on an ephemeral copy without touching product state."
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [/tmp/dsh-w1/READY.json, "the ephemeral copy of the harness home the report describes, under /tmp/dsh-w1"]
---

Build an independent second deployment so the W1 plugin can be exercised without touching the live server. Copy the installed harness home to /tmp/dsh-w1, put @cc/dsh-analysis 0.1.51 (from /home/iustimov/dsh-kit/plugins/cc-dsh-analysis-0.1.51.tgz) into the copy's web profile, prove with `node scripts/accept-task.mjs --home /tmp/dsh-w1 --profile web --cwd /home/iustimov/dsh-kit ... --dry-run` that the new plugin reads docs/analysis/harness-workflow.json (a real run would close a W1 row), and boot a second web server on port 3081 from the copy. Write the report to /tmp/dsh-w1/READY.json and quote it.
