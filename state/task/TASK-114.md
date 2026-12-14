---
id: TASK-114
kind: task
title: "Release: the new shell and the plan screen"
status: done
revision: 5
createdAt: 2026-12-11T14:47:24.318Z
updatedAt: 2026-12-11T14:48:32.411Z
boardId: task-mxj3nykd-d80y7x
chore: true
choreReason: "The plan projection, the plan screen and the shell exist only in the tree; the installed profile still serves the old panel and the old view generator, so the owner cannot see or use any of it."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: c165b9cc-c501-49c2-90dc-db86d670fdab
preset: devops
resultEvidence: ["check-portability 25/25 exit 0 (tarball:matches-source passes); kit-update --check --json: drift null, plan [], exit 0", "installed project-state 0.1.59, project-state-panel 0.1.118, test-cases 0.1.73; dependencies stayed at 35; wall time 8.87 s", "the installed views.mjs carries items (13 occurrences) and the installed panel client.js hash equals the tree and the archive (10d1f64b…)"]
resultSummary: "The new shell and the plan screen are installed: three plugins repacked and shipped, the installed generator carries plan items, the installed bundle is byte-equal to the tree, and portability is green."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-0.1.59.tgz]
sessions:
  - sessionId: c165b9cc-c501-49c2-90dc-db86d670fdab
    label: DEVOPS
    role: DEVOPS
    status: sleeping
    createdAt: 2026-12-10T15:35:20.568Z
---

Ship the plan screen and the new shell: rebuild the panel bundle, repack the changed plugins, install them, and prove the installed generator and bundle match the tree.
