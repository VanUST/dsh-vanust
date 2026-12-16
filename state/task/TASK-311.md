---
id: TASK-311
kind: task
title: "Deploy analysis 0.1.82: install and restart :3080"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:13:21.665Z
updatedAt: 2026-12-15T13:26:43.572Z
acceptance:
  - text: "`node scripts/kit-update.mjs --check --json` before apply quoted (expect analysis-0.1.82 in the plan)"
    done: false
  - text: "detached script stops the :3080 listener, runs `--apply`, starts `dsh web` on 3080 and appends each step with exit codes to /tmp/dsh-deploy-3080b.log"
    done: false
  - text: "after restart: installed analysis package version is 0.1.82, `--check --json` reports no drift, HTTP 200 on the GUI URL; report SHORT ≤15 lines; note the stand/port and that the server is left running"
    done: false
boardId: task-mxoq2az3-o9qecn
chore: true
choreReason: "Deployment of the changed analysis tarball (0.1.82: ARCH- decision ids through document intake) to the running GUI."
nonScope: ["no source edits", "no commits", "never delete or move ~/.dsh data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["deployment: install analysis 0.1.82 into the profile and restart dsh web on port 3080"]
---

Install the current build into the profile (analysis 0.1.82 is the changed tarball) and restart the GUI on :3080, using the same procedure as the last successful deploy: stop the dsh web process that listens on 127.0.0.1:3080, run `node scripts/kit-update.mjs --apply`, start `dsh web` again on port 3080, then prove from outside: installed analysis version 0.1.82, `node scripts/kit-update.mjs --check --json` no drift, HTTP 200 on the web URL. The restart ends this session, so launch the stop→apply→start sequence detached (setsid) with a log at /tmp/dsh-deploy-3080b.log and give the owner the reload note; do not delete anything under ~/.dsh.
