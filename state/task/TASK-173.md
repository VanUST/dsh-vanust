---
id: TASK-173
kind: task
title: "Restore the project-state core exports lost in the P1 extraction"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:10:20.355Z
updatedAt: 2026-12-14T11:46:54.399Z
acceptance:
  - text: "`plugins/project-state/lib/core.mjs` exports every name it exported before the P1 extraction — `sessionList` is the known missing one; compare the export list with HEAD and restore all missing re-exports"
    done: false
  - text: "`node --test plugins/taskboard/test/*.test.mjs` loads every test file again and passes, and the project-state suite stays 82/82"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 after repacking project-state"
    done: false
  - text: "no behaviour change, no deletion of any export"
    done: false
boardId: task-mxn687s8-dzk5ef
nonScope: ["no other change", "no second pass on >500 files"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/lib/, plugins/project-state/package.json]
---

Fix a regression from the P1 extraction: `plugins/project-state/lib/core.mjs` no longer exports `sessionList` (present in HEAD), so `plugins/taskboard/test/run-time-marks.test.mjs` fails to load and the taskboard suite dropped from 129 to 127 tests. Compare the export list of `core.mjs` with `git show HEAD:plugins/project-state/lib/core.mjs`, restore every missing export by re-exporting it from the new module that owns it, then run `node --test plugins/taskboard/test/*.test.mjs` (expect 129/129 with all files loading) and the project-state suite (82/82), repack project-state and prove `check-portability` exits 0. Short report.
