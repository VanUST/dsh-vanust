---
id: TASK-102
kind: task
title: "Drift ratchet: behind fails the check"
status: done
revision: 7
createdAt: 2026-12-11T13:28:41.496Z
updatedAt: 2026-12-11T14:06:38.081Z
boardId: task-mxj0ue9m-o8n0ff
chore: true
choreReason: "CHANGE ORDER 1's drift ratchet: the build drift is reported but never fails, so a machine can run an older build indefinitely and every measurement silently describes the wrong version."
nonScope: ["No change to how the drift is computed", "No profile or plugin change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["live projection fails naming the difference and the convergence command; a copy in sync passes; a copy with two differing plugins fails naming both; nothing measured passes with its reason", "make test reaches the check and fails on it"]
resultSummary: "Build drift now fails instead of warning, naming the differing plugins and the convergence command."
role: BACKEND
scope: [scripts/check-drift.mjs]
---

Make build drift fail instead of warn: a check that reads the drift the state core already computes, passes when the builds agree, fails naming the differing plugins when the running build is behind, and passes with a reason when nothing was measured.
