---
id: TASK-164
kind: task
title: "Extraction O1 retry: orchestrator helpers with behavioural tests"
status: done
revision: 6
createdAt: 2026-12-14T10:54:00.952Z
updatedAt: 2026-12-14T11:07:17.185Z
acceptance:
  - text: "`plugins/orchestrator/orchestrator.mjs` shrinks by the moved helpers, each new module ≤500 lines, with before/after counts quoted"
    done: false
  - text: "source-scanning assertions in the orchestrator tests are replaced by behavioural ones (import the exported constant/function instead of reading the file text); the assertion's meaning is kept, nothing is deleted; the `delegation-brief` path resolves from the new module"
    done: false
  - text: "the orchestrator suite passes (only the known architect-consult-gate fixture red may remain) and packaging is 25/25 after repacking"
    done: false
  - text: "`apply`, `delegate_task`, `task_wait` and closure state are NOT touched in this slot"
    done: false
boardId: task-mxn5n9e6-ku0emb
nonScope: ["panel, other plugins", "no behaviour change in the product; test edits are allowed only to replace source scanning with behavioural assertions"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/package.json, plugins/orchestrator/test/]
---

Retry O1 with the source-scanning tests allowed to change. Move the top-level helpers of `plugins/orchestrator/orchestrator.mjs` (roles and policy, brief and scope overlap, route choice, delegation admission helpers) into named modules ≤500 lines verbatim, and where an orchestrator test read the file's text to assert a constant or a policy sentence, change the test to import the exported constant/function instead (export that value from its new module) — the assertion's meaning stays, nothing is deleted (R-LEAN AC-1). Fix the `delegation-brief` path so `requiredOutputSection` resolves from `lib/`. If the role/route block fits better as a first sub-slot (roles ≈139–473, route ≈963–1372), do that and leave the rest for a later slot. Do not touch `apply`, `delegate_task`, `task_wait` or closure state. Then run the orchestrator suite, add modules to `files`, repack and prove `check-portability` exits 0. Short report.
