---
id: TASK-055
kind: task
title: "Bound the install: prefer offline, time out"
status: done
revision: 3
createdAt: 2026-12-11T09:36:45.291Z
updatedAt: 2026-12-11T09:39:30.657Z
boardId: task-mxiskhyh-orv82f
chore: true
choreReason: "The convergence hung twice for 8 and 11 minutes inside pnpm add on the network; local tarballs need no network, so the install must prefer the local store and be bounded."
inline: true
resultEvidence: ["scripts/kit-update.mjs: new PNPM_EXEC {env: npm_config_prefer_offline=true, npm_config_fetch_retries=2, npm_config_fetch_timeout=20000; timeout 300000; killSignal SIGTERM} passed as exec to all five runner calls in installPlugins (remove, store prune x2, add x2)"]
resultSummary: "The install path now prefers the local pnpm store and bounds every pnpm child at 300 s, so a network stall becomes a named failure instead of a wait of minutes. Edit only; the probe is pending because the subagent service is unavailable."
scope: [scripts/kit-update.mjs]
---

Make the plugin install prefer the local pnpm store and bound every pnpm child, so a missing network fails fast with a named error instead of hanging for minutes. Edit scripts/kit-update.mjs only; the proof by command belongs to a delegated run once the subagent service is back.
