---
id: TASK-187
kind: task
title: "Remove the last diagram mentions from PRESET-PROMPTS.md (presenter paragraph)"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:07:49.968Z
updatedAt: 2026-12-14T12:11:54.255Z
acceptance:
  - text: "`PRESET-PROMPTS.md` no longer names `diagram` as an artifact, as a renderer or as a kit tool; `grep -n 'diagram' PRESET-PROMPTS.md` returns nothing"
    done: false
  - text: "the presenter paragraph keeps every other sentence unchanged; quote `node scripts/check-documentation.mjs` with its exit code"
    done: false
boardId: task-mxn89nxt-jbhqjh
nonScope: ["no other document, no code", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DRAW]
role: DOCS
scope: [PRESET-PROMPTS.md]
---

Finish the diagrams text cleanup in the last file: `PRESET-PROMPTS.md:154`, the presenter paragraph. Remove `diagram` as an artifact choice ('a diagram when the relationships matter'), as a renderer in `(`presentation`, `dashboard`, `diagram`)` and from 'the kit's presentation/dashboard/diagram tools'; the tool and the renderer no longer exist. Keep every other sentence of the paragraph unchanged; then quote `node scripts/check-documentation.mjs` with its exit code.
