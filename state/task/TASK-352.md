---
id: TASK-352
kind: task
title: "Old leftover inline-docs: unfreeze the 2 panel modules (block + empty baseline)"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:34:25.064Z
updatedAt: 2026-12-15T15:36:06.359Z
acceptance:
  - text: "plugins/project-state-panel/build-client.mjs and plugins/project-state-panel/index.mjs each carry the four-field module block in the same format as every other decorated module (read scripts/check-inline-docs.mjs and a decorated module for the exact grammar); `scripts/inline-docs-baseline.json` becomes `[]` (no frozen file) and `node scripts/check-inline-docs.mjs` exit 0 with baseline 0 stale 0 — quote the output"
    done: false
  - text: "`node scripts/check-file-size.mjs` exit 0 (follow the check's own rule; do not edit the file-size baseline unless the check's documented convention says so — report what you did)"
    done: false
  - text: "`node plugins/project-state-panel/build-client.mjs` exit 0 and `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 (new version quoted; tarball matches source); panel tests `node --test plugins/project-state-panel/test/*.test.mjs` pass; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxov3g5f-zgq7i6
nonScope: ["no edits outside the two frozen modules, the baseline file and the regenerated client/tarball", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 0a59c44e-9d3f-4ffa-a07b-ec2754b184ac
preset: backend
reqIds: [R-INLINE]
role: BACKEND
scope: [plugins/project-state-panel/build-client.mjs, plugins/project-state-panel/index.mjs, scripts/inline-docs-baseline.json, plugins/project-state-panel/client.js]
sessions:
  - sessionId: 0a59c44e-9d3f-4ffa-a07b-ec2754b184ac
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:34:08.671Z
---

Close the inline-doc leftover (R-INLINE): add the four-field module block to the two frozen panel modules plugins/project-state-panel/build-client.mjs and index.mjs, empty the frozen baseline (scripts/inline-docs-baseline.json = []), rebuild the panel client, repack the panel, and keep check-inline-docs/file-size/tests/portability green. Quote commands/exit codes. Short report.
