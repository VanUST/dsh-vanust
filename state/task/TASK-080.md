---
id: TASK-080
kind: task
title: "Repack and install the panel split and the case fixes"
status: done
revision: 10
createdAt: 2026-12-11T11:27:06.869Z
updatedAt: 2026-12-11T11:31:13.370Z
boardId: task-mxiwicnc-4and79
chore: true
choreReason: "The panel, the case library and several other plugins changed; their archives are behind the sources, so portability is red and the installed profile keeps the old bytes."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["initial state reported before any change: check-portability exit 1 (24/25, tarball:matches-source on the panel and test-cases), kit-update drift null", "panel built from src and packed 0.1.114 → 0.1.115, test-cases 0.1.69 → 0.1.70; installed client.js sha256 8d896206… and test-cases.mjs 4d885ae6… equal their archives", "kit-update --apply → exit 0, wall 9.19 s; plugins.installed names exactly those two; profile dependencies 34 before and after", "check-portability → 25/25 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0"]
resultSummary: "The interrupted install is finished: the panel split and the case-library fixes are packed and installed as panel 0.1.115 and test-cases 0.1.70, a narrow 9.19 s install with the profile's 34 dependencies intact, portability at 25/25 and no drift."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-panel-0.1.115.tgz]
---

Repack and install every drifted plugin — the panel included, after its build — and leave the tree consistent: portability green, no drift, a narrow install with the profile's dependencies intact.
