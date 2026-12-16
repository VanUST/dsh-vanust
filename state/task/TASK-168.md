---
id: TASK-168
kind: task
title: "Extraction P2: panel store.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T11:00:27.158Z
updatedAt: 2026-12-14T11:07:07.651Z
acceptance:
  - text: "`plugins/project-state-panel/src/store.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the panel suite passes 66/66 with exit 0; the panel is REBUILT from source with its own build step and `node scripts/check-portability.mjs` exits 0 after repacking the panel"
    done: false
  - text: "the panel never becomes a second data owner: writes still go through the existing command with the shown revision, criteria ids keep their identity, a missing projection is never replaced by a plausible result"
    done: false
  - text: "moved bodies are the same code — only imports, exports and paths changed"
    done: false
boardId: task-mxn5viza-rejkym
nonScope: ["requirements.mjs, page.mjs, styles — other slots", "no behaviour change, no new feature, no UI change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/project-state-panel/src/store.mjs, plugins/project-state-panel/src/store/, plugins/project-state-panel/src/entry.mjs, plugins/project-state-panel/package.json]
---

Panel extraction slot P1: split `plugins/project-state-panel/src/store.mjs` (1 828 lines) into modules of at most 500 lines each — task rows, write command calls, projection read and check, requirement rows; register them in `plugins/project-state-panel/src/entry.mjs` where the original imports came from. Bodies move verbatim (only imports/exports/dedup of shared helpers); the panel stays a reader that sends writes through the existing command with the shown revision. Rebuild the client from source, run the panel suite (expect 66/66), repack the panel and prove `check-portability` exits 0. Short report.
