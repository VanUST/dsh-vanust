---
id: TASK-141
kind: task
title: "Boundary gate after the reload: make verify and the four C/E checks"
status: done
revision: 7
createdAt: 2026-12-14T09:56:22.135Z
updatedAt: 2026-12-14T11:05:45.890Z
boardId: task-mxn3l9xz-hhez26
chore: true
choreReason: "Boundary measurement after the owner reloaded the build: the whole gate has not run since Blocks A–E, and C4's expected green depends on the installed build. Verification of existing work, no change."
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["the boundary gate after the reload: read-only measurement"]
---

Run the boundary gate after the owner reloaded the build and report the true state of the tree against the running build: `make verify` to completion (background job, every gate's exit code and the first failing line of each red), then `context-bounds-proof`, `context-budget`, `tool-surface-proof`, `schema-lint`, `kit-update --check --json`, and the installed plugin versions so the measurement names the build it read. Read-only; fix nothing.
