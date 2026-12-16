---
id: TASK-167
kind: task
title: "Extraction O2b: delegate_task schema and execute phases into modules"
status: done
revision: 6
createdAt: 2026-12-14T10:57:50.235Z
updatedAt: 2026-12-14T11:07:07.717Z
acceptance:
  - text: "`plugins/orchestrator/orchestrator.mjs` is ≤500 lines and every new module ≤500, with before/after counts and module names quoted"
    done: false
  - text: "the orchestrator suite passes 114/115 or better (the known architect-consult-gate fixture may remain) and packaging is 25/25 after repacking"
    done: false
  - text: "the three execute phases receive the names they read explicitly and return the changed `task`/`analysisGate`/`analysisService`; tool schemas and prompt texts identical; no behaviour change"
    done: false
  - text: "source-scanning assertions on `delegate_task` texts become behavioural imports, assertions kept"
    done: false
boardId: task-mxn5s5p1-s1365v
nonScope: ["panel, other plugins", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/package.json, plugins/orchestrator/test/]
---

Extraction slot O2b: split the remaining `delegate_task` (schema + the 762-line `execute` with seams at 440 and 707) out of `plugins/orchestrator/orchestrator.mjs` (973 lines) into named modules of at most 500 lines each, assembled once inside `apply` in the original order. The three execute phases receive explicitly the locals they read and return the changed `task`, `analysisGate` and `analysisService`; side effects and awaits keep their order; tool schemas, `ROOT_POLICY` and `CHILD_POLICY` stay identical; source-scanning assertions on `delegate_task` texts become behavioural imports with the assertion kept. Then run the orchestrator suite, add new modules to `files`, repack and prove `check-portability` exits 0. Short report.
