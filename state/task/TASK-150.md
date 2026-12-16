---
id: TASK-150
kind: task
title: "Repack the panel after the styles extraction (C1)"
status: done
revision: 6
createdAt: 2026-12-14T10:16:35.340Z
updatedAt: 2026-12-14T10:22:00.710Z
acceptance:
  - text: "`node scripts/pack-plugin.mjs --dir plugins/project-state-panel` runs, quoting old and new version, sha256 and the removed tarball"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 with only the panel repacked"
    done: false
  - text: "the panel suite still passes (command + exit code) and the built client.js is the one from `node build-client.mjs`"
    done: false
  - text: "no source file is edited"
    done: false
boardId: task-mxn4b61k-zauqzj
nonScope: ["taskboard, project-state, analysis, orchestrator, test-cases — mid-extraction, do not pack", "no source edits, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PACK]
role: BACKEND
scope: [plugins/cc-dsh-project-state-panel-0.1.118.tgz, plugins/project-state-panel/package.json]
---

Unblock the packaging gate after extraction C1: the panel client was rebuilt from the split styles, so `plugins/cc-dsh-project-state-panel-0.1.118.tgz` is older than `client.js`. Repack ONLY that one package with `node scripts/pack-plugin.mjs --dir plugins/project-state-panel`, quote the new version, its sha256 and the removed tarball, then run `node scripts/check-portability.mjs` and quote the exit code — with the taskboard and project-state sources still mid-extraction by another slot, so do not pack them.
