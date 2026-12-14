---
id: TASK-053
kind: task
title: "Stop the install hanging on the network"
status: cancelled
revision: 2
createdAt: 2026-12-11T09:36:20.761Z
updatedAt: 2026-12-11T09:38:26.601Z
boardId: task-mxisjywn-4n1cuy
chore: true
choreReason: "The install hung twice for 8 and 11 minutes inside pnpm add while resolving over the network; a convergence must fail fast or stay offline instead of waiting on a network that local tarballs do not need."
nonScope: ["No change to what a convergence installs or to the drift definition", "No install, no restart in this row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [scripts/kit-update.mjs]
---

Stop a convergence from waiting minutes on a network it does not need: run the install's pnpm commands with offline-preferring settings, bound them, and make a stall a named failure; prove the environment and the bounded behaviour through the runner shim.
