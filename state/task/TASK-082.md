---
id: TASK-082
kind: task
title: "Install the rebuilt panel bundle"
status: done
revision: 6
createdAt: 2026-12-11T11:31:08.408Z
updatedAt: 2026-12-11T12:40:32.438Z
boardId: task-mxiwnkec-dgrwfs
chore: true
choreReason: "The panel's client.js was rebuilt after removing the duplicate key, so the packed panel archive and the installed build are behind the source again."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["panel built from src (client.js sha256 253cf030…, zero warnings), packed 0.1.115 → 0.1.116, installed bytes equal the archive", "kit-update --apply → exit 0, wall 8.56 s, plugins.installed names only the panel, profile dependencies 34 before and after", "check-portability → 25/25 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0"]
resultSummary: "The rebuilt panel is installed as 0.1.116: a narrow 8.56 s install of one plugin, the profile's 34 dependencies intact, portability at 25/25 and no drift."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-panel-0.1.115.tgz]
---

Repack and install the rebuilt panel and leave the tree consistent: portability green, no drift, one plugin touched.
