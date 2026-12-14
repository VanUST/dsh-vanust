---
id: TASK-051
kind: task
title: "Install only the plugin that drifted"
status: done
revision: 6
createdAt: 2026-12-11T09:34:40.472Z
updatedAt: 2026-12-11T09:38:36.137Z
boardId: task-mxishsvr-5u6nwe
chore: true
choreReason: "Every install removes all kit plugins, drops the lockfile and prunes the pnpm store, then re-adds every tarball, even when one plugin changed — the reason a single repack takes minutes."
nonScope: ["No change to pack-plugin, to the profile or to the harness pinning", "No install or restart in this row"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["faked runner, fresh process: one-plugin drift → `pnpm remove @cc/dsh-designmap` then `pnpm add <that tarball> …` (one plugin wide, lockfile kept); many-plugin drift → only those two names; same-filename hazard → lockfile dropped and store pruned; failed add → fallback with a second add", "full convergence probe: 29 kit tarballs, remove 29, add 29 kit tarballs plus 5 externals, ok true", "verifyInstalledBytes still runs from the unchanged caller path (scripts/kit-update.mjs:1745)"]
resultSummary: "The install is now proportional to the drift: with one plugin changed, only that plugin is removed and re-added (lockfile kept, no store prune), while the same-filename hazard and the failed-add fallback still take the full clear path; a full convergence still installs every kit tarball."
role: BACKEND
scope: [scripts/kit-update.mjs]
---

Make the plugin install proportional to the drift: when one plugin changed, remove and re-add only that one instead of every kit tarball, keeping the documented safety property (a tarball whose bytes changed under the same filename still lands) through the existing full-clear fallback. Prove with the captured pnpm argv for a one-plugin drift and a full drift.
