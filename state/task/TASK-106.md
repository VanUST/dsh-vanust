---
id: TASK-106
kind: task
title: "Release: pack and install the session's fixes"
status: done
revision: 7
createdAt: 2026-12-11T13:52:07.557Z
updatedAt: 2026-12-11T14:47:29.726Z
boardId: task-mxj1ov4i-1q58ad
chore: true
choreReason: "Nine plugins changed in the tree and the installed profile still carries the old builds, so the fixed close gate, the panel control, the drift ratchet and the removed orchestrator tools are not in force."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["check-portability 25/25; kit-update --check drift null; eight plugins repacked and installed; installed analysis sources hash equal to the tree"]
resultSummary: "The session's fixes are installed; the running server keeps the previous build until the restart the owner made."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.59.tgz]
---

Ship the session's fixes: repack the changed plugins, install them into the profile, and prove portability and the installer's plan are clean while naming plainly that the running server keeps the old build until the owner restarts.
