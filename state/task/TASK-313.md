---
id: TASK-313
kind: task
title: "Deploy analysis 0.1.83: install and restart :3080"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:26:42.786Z
updatedAt: 2026-12-15T14:42:17.129Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted (expect cc-dsh-analysis-0.1.83.tgz only)"
    done: false
  - text: "detached script stops the :3080 listener, runs --apply, starts dsh web on 3080, logs to /tmp/dsh-deploy-3080c.log with exit codes"
    done: false
  - text: "after restart: installed analysis 0.1.83, `--check --json` no drift, HTTP 200; report SHORT ≤12 lines with stand/port and the owner reload note"
    done: false
boardId: task-mxoqjgz5-wzscwk
chore: true
choreReason: "Deployment of analysis 0.1.83 (document intake keeps/re-readies the record; verified 97/97 and probe) to the running GUI so the owner's approval can re-ready the record."
nonScope: ["no source edits", "no commits", "never delete or move ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: install analysis 0.1.83 into the profile and restart dsh web on port 3080"]
---

Install analysis 0.1.83 into the profile and restart the GUI on :3080 with the same detached procedure as the two previous deploys: stop the dsh web listener on 127.0.0.1:3080, run `node scripts/kit-update.mjs --apply`, start `dsh web` on port 3080, verify from outside (installed analysis 0.1.83, `--check --json` no drift, HTTP 200 on the GUI URL), logging each step with exit codes to /tmp/dsh-deploy-3080c.log. Restart kills this orchestrator session, so launch detached (systemd-run --user unit, as last time) with node in PATH; leave the server running; never delete anything under ~/.dsh.
