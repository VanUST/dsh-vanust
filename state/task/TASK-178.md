---
id: TASK-178
kind: task
title: "Confirmation run after the review fixes: make verify and make test"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:30:50.719Z
updatedAt: 2026-12-14T11:46:55.199Z
acceptance:
  - text: "`make verify` exits 0 with every check's code quoted, or the first failing check and its line are quoted (run the remaining checks separately if make stops)"
    done: false
  - text: "`make test` exits 0 with its summary quoted, or its first failing step is quoted"
    done: false
  - text: "the six plugin suites and check-portability are quoted with exit codes and the installed vs in-tree versions are named"
    done: false
  - text: "the list of tracked source files still >500 lines by category is quoted; no file is edited"
    done: false
boardId: task-mxn6ya14-krxalj
nonScope: ["no edits, no fixes — report only"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-LEAN]
role: TESTER
scope: ["the boundary confirmation run after the review fixes: read-only measurement"]
---

Confirmation run after the review fixes and the B-30/B-23 fixes: `make verify` to completion (background job; quote every check's exit code and the first failing line of each red; run the remaining checks separately if make stops), `make test` to completion (quote its summary or its first failing step), `check-portability`, and the six plugin suites; name the installed vs in-tree versions and list tracked source files still over 500 lines by category. Read-only, fix nothing.
