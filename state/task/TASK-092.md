---
id: TASK-092
kind: task
title: "Pack and install the host adapter batch"
status: done
revision: 8
createdAt: 2026-12-11T12:40:26.751Z
updatedAt: 2026-12-11T12:51:27.331Z
boardId: task-mxiz4omr-n89rqb
chore: true
choreReason: "Thirteen plugin sources changed (host-kit is new, twelve consumers declare it), so every archive and the installed profile are behind the sources and portability is red."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["check-portability 25/25 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0", "profile dependencies 34 → 35, the one addition @cc/dsh-host-kit; import of the package from the profile resolves its four functions", "install wall time 9.45 s, plugins.installed 30 entries, manifest kept by pnpm"]
resultSummary: "The host adapter batch is packed and installed: host-kit 0.1.2 plus thirteen drifted plugins, portability 25/25, no drift left in the installer's plan, and the profile carries exactly one new dependency."
role: DEVOPS
scope: [plugins/cc-dsh-host-kit-0.1.2.tgz]
---

Ship the host adapter batch: pack host-kit and the twelve migrated consumers, install them, and prove portability green, no drift, the profile's dependencies intact plus host-kit, and the consumer suites still running.
