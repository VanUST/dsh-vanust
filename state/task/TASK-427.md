---
id: TASK-427
kind: task
title: "Diagnose completionContext after :3080 restart (registry_invalid still)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:51:17.802Z
updatedAt: 2026-12-16T11:55:52.533Z
acceptance:
  - text: "run from /home/iustimov/dsh-kit: `node -e \"import('./plugins/project-state/lib/completion-context.mjs').then(m=>{try{console.log(JSON.stringify(m.completionContext(process.cwd())))}catch(e){console.error(e.stack);process.exit(1)}})\"` and quote output/exit; repeat from the installed profile copy (/home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-project-state/lib/completion-context.mjs) with cwd /home/iustimov/dsh-kit"
    done: false
  - text: "check the restarted :3080 now runs the new build: pid, start time, HTTP 200, and that state/views/docs.json has PLAN.md row with stale [] (already seen) and check-drift exit 0; confirm :3080 log/unit if any shows project-state mounted or errors (find its output — it may be manual terminal; if no log say so)"
    done: false
  - text: "report SHORT ≤12 lines: completionContext result (registry.current, fingerprint lengths, stale/problems), any thrown error with message, :3080 pid/status; no restarts, no edits; never print secrets"
    done: false
boardId: task-mxq2kk1y-kh6q5h
chore: true
choreReason: "After the owner restarted :3080 the analysis completion check still says registry_invalid 'project-state core is not mounted'; the check swallows errors into that fallback, so run project-state completionContext directly to see whether it works or throws."
nonScope: ["no restarts or edits", "no secrets printed, no commit"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["read-only diagnostic: completionContext direct run + :3080 version check"]
---

Diagnose why completion context is still the fallback after the owner restarted :3080: run project-state completionContext directly on the workspace and on the installed copy; confirm :3080 runs the new build and report the exact error (if any). Read-only; short report.
