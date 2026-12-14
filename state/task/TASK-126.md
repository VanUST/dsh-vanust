---
id: TASK-126
kind: task
title: "Block 0.1 apply-guard and 0.5 un-poison the signals (B-3, B-5, B-6)"
status: review
revision: 5
createdAt: 2026-12-14T08:58:44.976Z
updatedAt: 2026-12-14T09:12:49.705Z
acceptance:
  - text: "`scripts/kit-update.mjs` refuses `--apply` when a dsh web server runs on that profile, names the PID and the restart step, and the refusal is proven by running it against a live server or a faithful stand-in"
    done: false
  - text: "the same command passes when no server runs on that profile (proven by running it)"
    done: false
  - text: "B-5: the destructive-guard test and the guard agree on one home root (DSH_HOME else ~/.dsh); the previously failing tests pass; the guard still refuses a `$home`-built target"
    done: false
  - text: "B-6: the test-cases suite no longer depends on state rows absent from the tree (REQ-103 / TASK-226); the suite is green for its own subject"
    done: false
  - text: "every claim is a command with its exit code; long suites run as background jobs"
    done: false
boardId: task-mxn1j5is-w3ndln
nonScope: ["no restart or convergence of :3080", "no change to the profile or to product behaviour under test beyond the named checks", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-LEAN]
role: BACKEND
scope: [scripts/kit-update.mjs, scripts/test/, plugins/orchestrator/test/, plugins/test-cases/test/, tests/]
---

Execute Block 0.1 and 0.5 of PLAN.md: (1) `scripts/kit-update.mjs` must refuse `--apply` while a `dsh web` server is running on that profile, naming the PID and the restart step — today it applies and leaves the process on the old build (B-3); (2) make the destructive-guard test and the guard agree on the home root (B-5: the test expects `~/.dsh` while `DSH_HOME` points elsewhere); (3) remove the two tests' dependence on state rows absent from the tree (`state/req/REQ-103.md`, `state/task/TASK-226.md`, B-6). Prove each by running the product and quoting command, output and exit code.
