---
id: TASK-073
kind: task
title: "Repack and install the delete-chain plugins"
status: done
revision: 6
createdAt: 2026-12-11T10:41:29.641Z
updatedAt: 2026-12-11T10:56:07.278Z
boardId: task-mxiuvp3o-vktaxp
chore: true
choreReason: "Analysis, test-cases and orchestrator sources changed since the last pack, so check-portability reports the archives behind their sources and the installed profile runs older bytes."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin → orchestrator 0.1.126, test-cases 0.1.68, analysis 0.1.57; installed bytes equal the archives", "kit-update --apply → exit 0, wall 8.87 s; plugins.installed names exactly those three; the log shows files.manifest-kept and the profile dependency count 34 before and after", "check-portability → 24/24 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0"]
resultSummary: "The three plugins whose sources moved are packed and installed: analysis 0.1.57, orchestrator 0.1.126, test-cases 0.1.68, with a narrow 8.87 s install, the profile's 34 dependencies intact, portability at 24/24 and no drift."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.56.tgz]
---

Repack and install the plugins whose sources moved, then prove the tree is consistent: portability green, no drift, and an install that touched only the drifted packages.
