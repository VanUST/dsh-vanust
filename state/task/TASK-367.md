---
id: TASK-367
kind: task
title: "Boundary fix: move repair-taskboard-refs into the taskboard plugin (I-ONE-WRITER)"
status: cancelled
revision: 5
createdAt: 2026-12-16T08:32:33.764Z
updatedAt: 2026-12-16T08:35:36.031Z
acceptance:
  - text: "the board repair command no longer reaches the taskboard writer from outside its owner: move the command into the taskboard plugin (e.g. plugins/taskboard/repair-refs.mjs or a maintenance entry inside plugins/taskboard/) and delete the scripts/repair-taskboard-refs.mjs copy (or keep a thin wrapper that does not import the writer); the taskboard plugin owns its data; add the required four-field module block + ACCEPTS/PROOF chain header to any new plugin module; do NOT add a new check-boundaries e"
    done: false
  - text: "the command keeps its behaviour: dry-run by default, --apply, backup of four board files before apply, removes only dangling R-* (against docs/analysis) and REQ-* (against state/req) ids, keeps valid ids, timeline note per changed row, idempotent; after the move a dry-run reports 0 changes on the current board; quote the commands (new path) and outputs"
    done: false
  - text: "`node scripts/check-boundaries.mjs --check` exit 0 quoted; `node scripts/check-inline-docs.mjs` exit 0; `node scripts/check-chain.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; `node scripts/pack-plugin.mjs --dir plugins/taskboard` exit 0 (new version quoted); `node scripts/check-portability.mjs` 25/25 exit 0; taskboard tests `node --test plugins/taskboard/test/*.test.mjs` pass; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤20"
    done: false
boardId: task-mxpvgmy4-yivqtw
nonScope: ["no exception without reading the rules and naming the reason", "no edits outside the repair command relocation (plus its references) and plugins/taskboard/", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 17e6a992-ad19-4d65-93da-d334d1669fac
preset: backend
reqIds: [R-LEGACYFIX]
role: BACKEND
scope: ["relocate the board repair command into the taskboard plugin owner (one-writer boundary fix)"]
sessions:
  - sessionId: 17e6a992-ad19-4d65-93da-d334d1669fac
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:57:43.887Z
---

Fix the boundary finding from TASK-364: scripts/repair-taskboard-refs.mjs reaches the taskboard writer from outside its owner (I-ONE-WRITER [board]). Move the repair command into plugins/taskboard (owner performs its own maintenance) with the same dry-run/apply/backup behaviour, remove the outside writer access, add module/chain headers to any new module, repack taskboard, and prove check-boundaries + all gates green. Short report.
