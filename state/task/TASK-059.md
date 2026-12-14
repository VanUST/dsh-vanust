---
id: TASK-059
kind: task
title: "Repack taskboard and install the drift"
status: done
revision: 7
createdAt: 2026-12-11T09:42:37.096Z
updatedAt: 2026-12-11T09:48:18.239Z
boardId: task-mxiss0lk-rfqcex
chore: true
choreReason: "The taskboard source moved (refusal prose now imported from the case library) and its archive still holds the old bytes, so tarball:matches-source is red and the installed build lacks the fix."
nonScope: ["No source edits", "No docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin → taskboard 0.1.130 → 0.1.131, tarball sha256 d021672c…; installed taskboard.mjs sha256 0b0123f4… equals the archive", "node scripts/check-portability.mjs → [PASS] tarball:matches-source, 23/23, exit 0", "node scripts/kit-update.mjs --check --json → drift null, plan [], exit 0", "install wall time 12.09 s (pnpm add 3.7 s, reused 28, downloaded 10) — the first run of the bounded, lockfile-keeping installer"]
resultSummary: "The taskboard archive matches its source again: 0.1.131 packed and installed, check-portability green at 23/23, kit-update reporting no drift, and the install finished in 12.09 s where the old path took tens of minutes."
role: DEVOPS
scope: [plugins/cc-dsh-taskboard-0.1.130.tgz]
---

Repack the drifted plugins and install them so the archive matches the source: check-portability green at 23/23 and kit-update reporting no drift. Report the wall time of the install — this is the first run of the proportional installer.
