---
id: TASK-056
kind: task
title: "Prove the install bound"
status: done
revision: 7
createdAt: 2026-12-11T09:37:05.416Z
updatedAt: 2026-12-11T09:39:47.201Z
boardId: task-mxiskxb1-8avw2g
chore: true
choreReason: "The orchestrator edited the install path inline to prefer the local store and bound every pnpm child; the proof by command needs the role that owns the binary."
nonScope: ["No change to pack-plugin, the profile, or the drift definition", "No install, no restart"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe through the exported installPlugins with a fake runner: steady path 2 pnpm calls, fallback path 4, every call carrying {offline true, retries 2, fetchTimeout 20000, timeout 300000, killSignal SIGTERM}", "stall probe with the same exec object and a 300 ms bound: ETIMEDOUT / SIGTERM after 304 ms, reported by runVisible's warn, installPlugins returns ok false"]
resultSummary: "The bound is in force on every install-path pnpm call: the offline-preferring environment and the 300 s limit reach all of them, and a simulated stall ends as a named ETIMEDOUT failure in 304 ms instead of hanging."
role: BACKEND
scope: [scripts/kit-update.mjs]
---

Prove the bound: capture the environment and timeout every install-path pnpm call carries, simulate a stall so the failure is named, and report the exact output and exit codes.
