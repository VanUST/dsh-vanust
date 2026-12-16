---
id: TASK-175
kind: task
title: "One boundary run after the extraction wave: make verify and make test"
status: cancelled
revision: 7
createdAt: 2026-12-14T11:11:12.819Z
updatedAt: 2026-12-14T11:46:55.143Z
boardId: task-mxn69exq-acj9ol
chore: true
choreReason: "Owner-requested single full run after the extraction wave and the two regression fixes: make verify and make test to completion, read-only, quoting every check exit code; verification of existing work, no change."
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["the boundary run after the extraction wave: read-only measurement"]
---

Run the boundary once after the extraction wave and the regression fixes: `make verify` to completion (background job; quote every check's exit code and the first failing line of each red; if make stops, run the remaining checks separately), then `make test` to completion and quote its summary; name the installed and in-tree versions of the six changed packages. Read-only, fix nothing.
