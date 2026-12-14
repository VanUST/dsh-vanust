---
id: TASK-066
kind: task
title: "Install the five packed plugins without losing profile dependencies"
status: done
revision: 9
createdAt: 2026-12-11T09:58:23.469Z
updatedAt: 2026-12-11T10:41:35.538Z
boardId: task-mxitcaxu-pwdazv
chore: true
choreReason: "Five plugins changed since the last install (analysis, orchestrator, taskboard, proof-guard, outline), so the archives and the installed profile lag the sources."
nonScope: ["No profile content change beyond the install", "No restart, no docs"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply --no-tools --keep-model-config → exit 0, wall 7.36 s; log: files.manifest-kept profiles/web/package.json, then pnpm remove of exactly the five old archives and add of exactly the five new ones", "profile manifest: 34 dependencies and 29 @cc entries before and after; installed analysis 0.1.56, orchestrator 0.1.125, taskboard 0.1.132, proof-guard 0.1.13, outline 0.1.7, each byte-identical to its archive", "check-portability → 24/24 PASS, exit 0; kit-update --check --json → drift null, plan [], exit 0"]
resultSummary: "The install is narrow and safe at last: the five drifted plugins were replaced, the profile kept all 34 dependencies (29 @cc), the wall time fell to 7.36 s from tens of minutes, and the portability and drift checks are green."
role: DEVOPS
scope: [scripts/kit-update.mjs]
---

Install the five packed plugins and prove the install is now narrow and safe: the profile keeps its dependency count, only the five drifted plugins are touched, and the checks stay green.
