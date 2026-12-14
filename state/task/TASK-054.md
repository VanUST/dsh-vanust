---
id: TASK-054
kind: task
title: "Stop the install hanging on the network"
status: cancelled
revision: 2
createdAt: 2026-12-11T09:36:27.457Z
updatedAt: 2026-12-11T09:38:26.985Z
boardId: task-mxisk45w-fqfogv
chore: true
choreReason: "The install hung twice for 8 and 11 minutes inside pnpm add while resolving over the network; local tarballs need no network, so a convergence must prefer offline and be bounded."
nonScope: ["No change to what a convergence installs or to the drift definition", "No install, no restart in this row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [scripts/kit-update.mjs]
---

Run the install's pnpm commands with offline-preferring settings and a bound, so a missing network fails fast instead of hanging; prove the environment and a simulated stall through the runner shim.
