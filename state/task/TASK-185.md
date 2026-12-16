---
id: TASK-185
kind: task
title: "Finish diagrams text cleanup in NOTICE, PRESET-PROMPTS.md, host-kit README"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:00:23.384Z
updatedAt: 2026-12-14T12:07:04.639Z
acceptance:
  - text: "`NOTICE`, `PRESET-PROMPTS.md` and `plugins/host-kit/README.md` no longer mention the deleted diagrams plugin, the `diagram` tool or the removed skill; any plugin count there is 29 and skills 19"
    done: false
  - text: "`grep -n 'diagram\\|diagrams\\|explain-diagram' NOTICE PRESET-PROMPTS.md plugins/host-kit/README.md` returns nothing; `node scripts/check-documentation.mjs` exits 0"
    done: false
  - text: "no other text is changed; quote commands with exit codes"
    done: false
boardId: task-mxn80hgl-6d5nzl
nonScope: ["no other file", "no code, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DRAW]
role: BACKEND
scope: [NOTICE, PRESET-PROMPTS.md, plugins/host-kit/README.md]
---

Finish the text cleanup after the diagrams removal in the three files the docs role could not write: `NOTICE` (lines 13, 25-28), `PRESET-PROMPTS.md:154`, `plugins/host-kit/README.md:41,44`. Remove the mentions of the deleted `diagrams` plugin, the `diagram` tool and the removed skill; keep the surrounding facts; after the edit `grep -n 'diagram\|diagrams\|explain-diagram'` over those three files returns nothing and `node scripts/check-documentation.mjs` exits 0.
