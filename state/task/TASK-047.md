---
id: TASK-047
kind: task
title: "Repack the plugins whose sources moved ahead of their archives"
status: done
revision: 6
createdAt: 2026-12-11T09:13:05.434Z
updatedAt: 2026-12-11T09:42:40.652Z
boardId: task-mxirq0dv-r6prdb
chore: true
choreReason: "The sources of several plugins moved ahead of their packed tarballs (check-portability's tarball:matches-source is red on project-state and taskboard), and the orchestrator changes from this session are not installed either."
nonScope: ["No source edits, no profile row, no docs", "No restart, no session data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/check-portability.mjs → [PASS] tarball:matches-source, 23/23 checks, exit 0", "node scripts/kit-update.mjs --check --json → drift null, plan [], exit 0", "five plugins repacked and installed: orchestrator 0.1.123, project-state 0.1.57, project-state-panel 0.1.114, taskboard 0.1.130, delegation-brief 0.1.13; installed key files match their archives", "convergence: kit-update --apply --no-tools --keep-model-config with offline flags → exit 0 in 4.7 s, plugins.verified 29/29"]
resultSummary: "The packed archives are back in line with their sources: five plugins repacked and installed, check-portability green at 23/23 including tarball:matches-source, and kit-update reports no drift."
role: DEVOPS
scope: [plugins/cc-dsh-orchestrator-0.1.122.tgz]
---

Bring the packed archives back in line with their sources: repack every plugin whose source moved ahead of its tarball, install and apply, and prove that check-portability's tarball:matches-source is green and kit-update reports no drift.
