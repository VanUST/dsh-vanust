---
id: TASK-132
kind: task
title: "Repack the orchestrator plugin after the task_wait fix"
status: cancelled
revision: 6
createdAt: 2026-12-14T09:14:26.838Z
updatedAt: 2026-12-14T09:59:13.377Z
acceptance:
  - text: "`node scripts/check-portability.mjs` exits 0 with tarball:matches-source passing for the orchestrator package"
    done: false
  - text: "the quoted new tarball name/version and its sha256, and the old tarball is gone"
    done: false
  - text: "no source file is edited"
    done: false
boardId: task-mxn239h1-zp1waa
nonScope: ["no source edits", "no convergence, no server restart", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PACK, R-WAIT]
role: BACKEND
scope: [plugins/cc-dsh-orchestrator-0.1.128.tgz, plugins/orchestrator/package.json]
---

The `task_wait` fix (R-WAIT) edited `plugins/orchestrator/orchestrator.mjs` and `plugins/orchestrator/lib/child-wait.mjs`, so the packed tarball `plugins/cc-dsh-orchestrator-0.1.128.tgz` is now older than its source and `tarball:matches-source` will fail. Repack the orchestrator plugin with the kit's own tool and prove the packaging gate green: quote the pack output (old and new version, sha256, removed tarball) and `node scripts/check-portability.mjs` with its exit code. Then confirm `node --test plugins/orchestrator/test/child-wait.test.mjs` still exits 0.
