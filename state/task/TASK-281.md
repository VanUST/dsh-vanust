---
id: TASK-281
kind: task
title: "Boundary fixes: remove bench/browser.mjs, update taskboard-role-proof for the lifecycle rule"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:03:09.303Z
updatedAt: 2026-12-15T11:57:17.493Z
acceptance:
  - text: "`node scripts/check-boundaries.mjs --check` exits 0: the one-off verification harness `plugins/project-state-panel/bench/browser.mjs` (unreferenced by product/tests, reaches the taskboard writer and the journal outside their owners) is removed from the tree, or reworked so it no longer reaches them — say which and why"
    done: false
  - text: "`scripts/taskboard-role-proof.mjs` passes: its fixture/expectation matches the owner's lifecycle rule (R-LIFECYCLE: a child that finished AND returned a message goes to review; a child that ended without a message or was interrupted stays active; failure blocked) — update the fixture and the check wording, do not weaken the proof"
    done: false
  - text: "`node scripts/check-file-size.mjs` exit 0 and `node scripts/check-portability.mjs` exit 0 (repack taskboard if its source changed); quote commands and exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxoleuf6-oc7m97
nonScope: ["no edits to panel src or the two failing panel tests (parallel task)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-UXPANEL]
role: BACKEND
scope: [plugins/project-state-panel/bench/browser.mjs, scripts/taskboard-role-proof.mjs]
---

Fix the two boundary findings after the panel rework: remove (or rework) the one-off `plugins/project-state-panel/bench/browser.mjs` harness that `check-boundaries` refuses for reaching the taskboard writer and the project journal outside their owners, and update `scripts/taskboard-role-proof.mjs` for the owner's lifecycle rule (finished with a returned message → review; interrupted or no message → active). Prove `check-boundaries`, the proof, `check-file-size` and `check-portability` exit 0. Short report.
