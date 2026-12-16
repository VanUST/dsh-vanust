---
id: TASK-169
kind: task
title: "Extraction P3: panel requirements.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T11:02:05.006Z
updatedAt: 2026-12-14T11:07:00.786Z
acceptance:
  - text: "`plugins/project-state-panel/src/requirements.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the panel suite passes 66/66, the client is rebuilt from source, and packaging is 25/25 after repacking"
    done: false
  - text: "the list stays the owner of the selection; closing an editor returns focus; unmeasured coverage is never drawn as uncovered criteria; every public export stays importable from requirements.mjs"
    done: false
  - text: "moved bodies are the same code — only imports, exports and paths changed"
    done: false
boardId: task-mxn5xlwk-0qvkej
nonScope: ["page.mjs — later slot", "no behaviour change, no UI change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/project-state-panel/src/requirements.mjs, plugins/project-state-panel/src/requirements/, plugins/project-state-panel/src/entry.mjs, plugins/project-state-panel/src/plan.mjs, plugins/project-state-panel/src/page.mjs, plugins/project-state-panel/package.json]
---

Panel extraction slot P3: split `plugins/project-state-panel/src/requirements.mjs` (1 023 lines) into modules of at most 500 lines each — coverage, evidence and case read in one module, card and forms in another — moving the bodies verbatim and keeping every public export importable from `requirements.mjs` (entry.mjs, page.mjs and plan.mjs import from it). The list stays the owner of the selection, closing the editor returns focus, and unmeasured coverage is never drawn as uncovered criteria. Rebuild the client from source, run the panel suite (expect 66/66), repack the panel and prove `check-portability` exits 0. Short report.
