---
id: TASK-076
kind: task
title: "Repack and install the case library fix"
status: done
revision: 6
createdAt: 2026-12-11T10:56:02.284Z
updatedAt: 2026-12-11T11:27:12.996Z
boardId: task-mxivefi9-dnzzoj
chore: true
choreReason: "The test-cases source moved (the review defect and the summary contract) and its archive still holds the old bytes, so portability is red and the installed build keeps the hole."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin → test-cases 0.1.68 → 0.1.69, tarball sha256 a6a1843a…; installed test-cases.mjs sha256 d9ef95c3… equals the archive", "kit-update --apply → exit 0, wall 7.75 s; plugins.installed names only cc-dsh-test-cases-0.1.69.tgz; files.manifest-kept and 34 dependencies before and after", "check-portability → 24/24 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0"]
resultSummary: "The case library with the review fixes is packed and installed as 0.1.69: a narrow 7.75 s install that touched only that plugin, with the profile's 34 dependencies intact, portability at 24/24 and no drift."
role: DEVOPS
scope: [plugins/cc-dsh-test-cases-0.1.68.tgz]
---

Repack and install the case library with its review fixes, then show portability green, no drift and an install that touched only that plugin.
