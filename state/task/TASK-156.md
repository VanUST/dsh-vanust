---
id: TASK-156
kind: task
title: "Extraction P1: project-state core.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:34:06.270Z
updatedAt: 2026-12-14T10:51:41.556Z
acceptance:
  - text: "`plugins/project-state/lib/core.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the project-state suite passes (command + exit code) and packaging is 25/25 after repacking"
    done: false
  - text: "the lock and write order survive: check under the same lock as the write, write entity → journal line → counter; projections never append to the project journal"
    done: false
  - text: "moved bodies are the same code — only imports, exports and factory assembly changed"
    done: false
boardId: task-mxn4xomw-5l2hah
nonScope: ["analysis, test-cases, orchestrator, panel, taskboard — other slots", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/project-state/lib/, plugins/project-state/package.json]
---

Extraction slot P1: split `plugins/project-state/lib/core.mjs` (1 487 lines) into modules of at most 500 lines each, following the architect's contract and the pattern that worked for taskboard. Order: file operations and journal → entity operations by family → restore and projections. Write operations move whole with their lock, readEntity/writeEntity/appendJournal and peekNextId; read checks get readJournal and scanEntities without write access; rebuild gets the fields the contract names. The single lock for `root/.lock` and the write order (entity write → journal line → counter) must survive; projections never append to the project journal; the public `journal()` keeps its current behaviour (appendJournal without withLock). Then run the project-state suite, add the new modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
