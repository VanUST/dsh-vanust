---
id: TASK-356
kind: task
title: "Old leftover G1–G3: last frozen module plugins/project-state/index.mjs gets chain header"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:42:24.212Z
updatedAt: 2026-12-15T15:45:45.125Z
acceptance:
  - text: "plugins/project-state/index.mjs carries the same ACCEPTS/PROOF header as the other 55 modules (grammar from plugins/proof-guard/lib/chain.mjs; requirements served by this module and the real proof script path or NONE/none per the convention); the check-chain frozen list is now empty (remove the frozen entry for that path in scripts/check-chain.mjs); `node scripts/check-chain.mjs` exit 0 reporting all modules pass (e.g. 56 module(s) pass, 0 frozen) — quote output"
    done: false
  - text: "`node scripts/pack-plugin.mjs --dir plugins/project-state` exit 0 (new version quoted; tarball matches source), `node scripts/check-portability.mjs` 25/25 exit 0 (note: a sibling task edits taskboard — if portability fails only on taskboard, say so and do not touch it), `node scripts/check-file-size.mjs` exit 0, `node scripts/check-inline-docs.mjs` exit 0; project-state tests `node --test plugins/project-state/test/*.test.mjs` pass; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; S"
    done: false
boardId: task-mxovdwdl-bc8q76
nonScope: ["no edits outside plugins/project-state/index.mjs, scripts/check-chain.mjs and the project-state tarball", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CHAIN]
role: BACKEND
scope: ["header comment of the last frozen plugin module and its frozen-list entry in check-chain (comment-only)"]
---

Finish the chain header leftover: add the ACCEPTS/PROOF header to the last frozen module plugins/project-state/index.mjs, empty the check-chain frozen list so all modules pass, repack project-state, and keep portability/file-size/inline-docs/tests green. Quote commands/exit codes. Short report.
