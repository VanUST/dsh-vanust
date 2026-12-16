---
id: TASK-139
kind: task
title: "Block E1: the ops class so repack and restore need no Analysis Record"
status: done
revision: 6
createdAt: 2026-12-14T09:51:08.025Z
updatedAt: 2026-12-14T10:00:09.768Z
acceptance:
  - text: "a repack or a restore is accepted as class `ops` and does not demand an Analysis Record, proved by a command or test with exit codes"
    done: false
  - text: "the class gate in plugins/analysis/store.mjs and the accepted class list in plugins/taskboard/taskboard.mjs agree on the same set (one owner, no second copy)"
    done: false
  - text: "a genuine L1/L2 change is still refused without a ready record, shown by a test that stays green"
    done: false
  - text: "no source outside the named two components is edited; packaging stays consistent or the needed repack is quoted"
    done: false
boardId: task-mxn3efq8-ihyqeh
nonScope: ["no persona, no profile, no restart", "no change to L1/L2 willingness to demand a record", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PACK]
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/taskboard/taskboard.mjs, plugins/analysis/test/, plugins/taskboard/test/]
---

Implement Block E1 from PLAN.md: a manifest version bump is not a contract change. Add an `ops` change class so a repack or a restore is accepted without an Analysis Record, in the analysis gate (`plugins/analysis/store.mjs`, `gate()` / `CHANGE_CLASSES`) and in the taskboard's accepted class list (`plugins/taskboard/taskboard.mjs`), with ONE owner for the class set — the taskboard must not restate a second list. Prove: a repack-class task passes with no record; a genuine L1/L2 task is still refused without a ready record (test green); the class sets cannot drift (a test or a shared import). Then report the touched files, their versions and whether a repack is needed for consistency.
