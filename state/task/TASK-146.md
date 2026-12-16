---
id: TASK-146
kind: task
title: "Extraction row C: orchestrator, panel and the portability check to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:07:45.633Z
updatedAt: 2026-12-14T10:21:48.266Z
acceptance:
  - text: "every file in the row is ≤500 lines, with before/after counts quoted"
    done: false
  - text: "the orchestrator and panel suites pass (command + exit code) and the panel is rebuilt from source, not hand-edited"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 after repacking what changed"
    done: false
  - text: "no refusal text, data format or write order changed; the extraction of check-portability keeps the result order and the exit code"
    done: false
boardId: task-mxn3zsjz-wn976u
nonScope: ["taskboard, analysis, test-cases, project-state/lib — other rows", "no behaviour change, no new feature", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [plugins/orchestrator/, plugins/project-state-panel/, scripts/check-portability.mjs]
---

Execute extraction row C of PLAN ADDITION 9, following the seams named in TASK-143's note. Split `plugins/orchestrator/orchestrator.mjs` (2 486 lines), `plugins/project-state-panel/src/store.mjs` (1 828), `requirements.mjs` (1 023), `page.mjs` (1 415), `styles.mjs` (830) and `scripts/check-portability.mjs` (1 174) so that every resulting source file is at most 500 lines. Move whole units: role catalog and policies, brief and scope overlap, route choice, delegation admission, child start, review and wait registration; for the panel the task rows, write commands, projection read and check, requirement rows, page actions and mode display, style blocks in their original order. The entry points keep their exports and the tool registration; the panel is REBUILT from source with its own build step, never hand-edited. Behaviour must not change: a refusal before the task exists leaves no row and no child, a cancelled response never updates a newer page, the page still inserts one stylesheet. Then run the orchestrator and panel suites, rebuild the client, repack what changed and prove portability, quoting commands and exit codes. Keep the report short.
