---
id: TASK-134
kind: task
title: "Block A1 baseline commit and Block B deadlock fixes (F1-F4) plus E4"
status: active
revision: 3
createdAt: 2026-12-14T09:26:28.661Z
updatedAt: 2026-12-14T09:26:29.411Z
acceptance:
  - text: "A1: a branch `harness-workflow-baseline` exists and one commit holds the working tree; `git status --porcelain` is clean and the commit hash is quoted"
    done: false
  - text: "B1: an intake with capability and acceptance leaves the record `ready`, writes the trace row, and does not create a pending impact; an intake missing them is refused and writes nothing"
    done: false
  - text: "B2: `analysis_intake` action `resolve` clears all impacts for the orchestrator and returns the record to `ready` with readiness ok; a patch with an authored field is still refused `owner_only_field`"
    done: false
  - text: "B3: `task_close` with a run on an unapproved-basis requirement closes the row and writes evidence; the requirement stays `unverified` with the reason; the `proven` transition still refuses `authority_approval_required`"
    done: false
  - text: "B4: a task blocked on an owner decision does not count against BOARD_WIP_LIMIT; both counts are printed; six owner-blocked rows do not refuse a delegation"
    done: false
  - text: "E4: `task_wait` returns the closed task's evidence (`named_wait_evidence_count` non-zero)"
    done: false
  - text: "tests of the touched plugins pass, quoting commands and exit codes"
    done: false
boardId: task-mxn2iqjb-z5675o
nonScope: ["A2 install/restart, C1–C4 checks, D persona budget, E1–E3 — other blocks", "no commit after the baseline one except the baseline itself: the branch commit is A1, then work continues in the working tree", "no restart"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a0e50417-0ce1-44d2-86bf-d50222c95b2c
preset: backend
reqIds: [R-INTAKE, R-CLOSE, R-WAIT]
role: BACKEND
scope: [plugins/analysis/, plugins/taskboard/, plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, "git branch harness-workflow-baseline and one baseline commit"]
sessions:
  - sessionId: a0e50417-0ce1-44d2-86bf-d50222c95b2c
    label: BACKEND
    role: BACKEND
    status: active
    createdAt: 2026-12-14T08:51:32.942Z
---

Do Block A1 and Block B of the reviewer's order (PLAN.md section 'Reviewer order, 2026-12-14 — Blocks A–E'), plus E4. A1: create branch `harness-workflow-baseline` and commit the working tree (so HEAD becomes the baseline every later red/green compares against). B1 (F1): analysis intake produces a complete draft — capability and acceptance are required (refuse the intake if absent, write nothing), the trace row is created with it, and appending a requirement with contractImpact none does not push a pending impact. B2 (F2): `analysis_intake` gains action `resolve` with `{initiative, expectedRev, resolveImpacts:'all'}` allowed for the orchestrator (it authors no field), and when the last impact resolves with readiness ok the record returns to `ready` without an explicit status patch. B3 (F3): `task_close` accepts the accepted case run, writes the evidence and closes the row even when the requirement's basis is a proposal; the requirement's move to `proven` still requires the owner basis (`authority_approval_required` moves to the proven transition). B4 (F4): rows blocked on an owner decision do not count against BOARD_WIP_LIMIT; print both counts. E4: fix `child-wait.mjs` to read the board's evidence path (`task.result.evidence`) with `named_wait_evidence_count` non-zero. Prove each by a test or driver with exit codes; run the touched plugins' test suites (background job for long ones) and report the failures honestly.
