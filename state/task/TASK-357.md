---
id: TASK-357
kind: task
title: "Chain leftover: ACCEPTS/PROOF for the two unfrozen panel modules + repack"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:45:44.103Z
updatedAt: 2026-12-15T15:55:50.419Z
acceptance:
  - text: "plugins/project-state-panel/index.mjs and build-client.mjs carry the ACCEPTS/PROOF header inside their module block following the grammar in plugins/proof-guard/lib/chain.mjs and the same style as other modules (requirements served and a real proof script or NONE/none); `node scripts/check-chain.mjs` exit 0 with all modules passing (e.g. 58 checked, 0 findings, 0 frozen) — quote output"
    done: false
  - text: "`node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 (new version quoted; tarball matches source), `node scripts/check-portability.mjs` quote (sibling task edits plugins/taskboard — if failure is only taskboard names, say so), `node scripts/check-file-size.mjs` quote (taskboard may be red from sibling task; panel files must be within baseline), `node scripts/check-inline-docs.mjs` exit 0; panel tests `node --test plugins/project-state-panel/test/*.test.mjs` pass; NEVER touch/s"
    done: false
boardId: task-mxovhle8-5vi7rv
nonScope: ["no edits outside the two panel modules and the panel tarball", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CHAIN]
role: BACKEND
scope: ["chain header comments of the two panel modules (comment-only) + panel tarball"]
---

Close the two check-chain findings introduced by the inline-doc unfreeze: add the ACCEPTS/PROOF header lines to plugins/project-state-panel/index.mjs and build-client.mjs (inside their module block), repack the panel, and prove check-chain exit 0 with all modules pass. Quote commands/exit codes. Short report.
