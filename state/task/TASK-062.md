---
id: TASK-062
kind: task
title: "Install orchestrator 0.1.124 and skills 0.1.19"
status: done
revision: 6
createdAt: 2026-12-11T09:48:13.926Z
updatedAt: 2026-12-11T09:58:27.691Z
boardId: task-mxisz8k2-rkv7u0
chore: true
choreReason: "Orchestrator 0.1.124 and skills 0.1.19 are packed but not installed, so the profile still runs the old bytes; this install also proves the proportional path end to end."
nonScope: ["No source edits, no docs, no restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply --no-tools --keep-model-config → exit 0, wall 11.59 s (pnpm add 3.9 s); installed orchestrator 0.1.124 and skills 0.1.19, both byte-identical to their archives", "check-portability → 24/24 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0", "the install log named all 29 plugins and dropped the lockfile — setMismatch was true because installFiles had just overwritten the profile package.json with the kit's dependency-free copy"]
resultSummary: "Orchestrator 0.1.124 and skills 0.1.19 are installed and byte-identical to their archives, with check-portability at 24/24 and no drift; the install exposed the ordering defect that keeps every apply wide, fixed separately."
role: DEVOPS
scope: [plugins/cc-dsh-orchestrator-0.1.124.tgz]
---

Install the new orchestrator and skills tarballs, prove the install stayed narrow (only drifted packages removed) and fast, and leave kit-update reporting no drift with check-portability at 24/24.
