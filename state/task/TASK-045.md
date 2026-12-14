---
id: TASK-045
kind: task
title: "E-W5b: install the close-guard build"
status: done
revision: 6
createdAt: 2026-12-11T09:09:14.945Z
updatedAt: 2026-12-11T09:13:10.653Z
boardId: task-mxirl3r5-irc0bq
chore: true
choreReason: "The close-guard change lives only in the source; the installed build still refuses the deadlocked close, so the deadlock the owner wants gone is still present in what runs."
nonScope: ["No profile edit, no other plugin, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin → 0.1.54 → 0.1.55, tarball sha256 a6076812…; installed 0.1.55 analysis.mjs sha256 c47fa1bd… equals the archive bytes", "installed guard line 1030: if (!(lastTask && runs.length > 0)) return `analysis: ${refusal.message}` — the 0.1.54 archive has no such condition", "kit-update --apply → exit 0; kit-update --check --json → drift null, plan []; node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail", "probe on a copy through the installed module: foreign case refused naming AC-1..AC-3; own criterion allowed; no run keeps the refusal; record unchanged (rev 23, R-SEAT unverified, debt 0)"]
resultSummary: "@cc/dsh-analysis 0.1.55 is installed with the narrowed close-guard: the last-outstanding-task refusal now fires only when the close carries no run, and the installed bytes equal the archive."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.55.tgz]
---

Ship the close-guard fix: bump and pack @cc/dsh-analysis to 0.1.55, install and apply, prove the installed bytes equal the archive and the removed refusal is gone, then show from the live tool surface that a traced row with a measured run closes.
