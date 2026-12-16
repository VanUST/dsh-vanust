---
id: TASK-170
kind: task
title: "Extraction P4: panel page.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T11:03:02.297Z
updatedAt: 2026-12-14T11:08:33.426Z
acceptance:
  - text: "`plugins/project-state-panel/src/page.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the panel suite passes 66/66, the client is rebuilt from source, and packaging is 25/25 after repacking"
    done: false
  - text: "the page keeps workspace and screen selection with one owner; a cancelled response never updates a newer page; a write keeps the revision of the shown record; the page still inserts one stylesheet"
    done: false
  - text: "public exports of page.mjs (`ProjectStatePage`, `PanelTrigger`, `sessionsOfWorkspace`, `pickSession`, icons, `applyTaskStatus`) stay importable"
    done: false
boardId: task-mxn5yu55-0qz3pi
nonScope: ["other plugins, tests — not this slot", "no behaviour change, no UI change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/project-state-panel/src/page.mjs, plugins/project-state-panel/src/page/, plugins/project-state-panel/src/entry.mjs, plugins/project-state-panel/package.json]
---

Panel extraction slot P4, the last product file: split `plugins/project-state-panel/src/page.mjs` (1 415 lines) into modules of at most 500 lines each — load and request cancellation, owner actions by family, mode display — moving bodies verbatim and keeping every public export importable from `page.mjs` (`ProjectStatePage`, `PanelTrigger`, `sessionsOfWorkspace`, `pickSession`, icons, `applyTaskStatus`). The page keeps workspace and screen selection with one owner, a cancelled response never updates a newer page, a write keeps the revision of the shown record, and the page still inserts one stylesheet. Rebuild the client from source, run the panel suite (expect 66/66), repack the panel and prove `check-portability` exits 0. Short report.
