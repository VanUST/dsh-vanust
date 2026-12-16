---
id: TASK-257
kind: task
title: "R-LEAN group 1: rewrite 8 tests from source-text scans to behaviour/owner constants"
status: cancelled
revision: 5
createdAt: 2026-12-14T16:20:50.119Z
updatedAt: 2026-12-14T16:31:20.406Z
acceptance:
  - text: "the first group of forbidden text scans is rewritten to assert behaviour or import the owner's exported constants (B-37 rule): `plugins/orchestrator/test/policy-gating.test.mjs`, `plugins/orchestrator/test/harness-seam.test.mjs`, `plugins/orchestrator/test/architect-consult-gate.test.mjs`, `plugins/orchestrator/test/delegation-basis.test.mjs`, `plugins/role-model/test/role-model.test.mjs`, `plugins/test-cases/test/acceptance-artifacts.test.mjs`, `plugins/test-cases/test/batch-gate.test.mjs`, `pl"
    done: false
  - text: "each rewritten test's `node --test` exits 0; the affected plugin suites pass; `check-file-size` exit 0 and `check-portability` exit 0; file text scans count goes down by these files; report SHORT: ≤15 lines with the list of remaining files"
    done: false
boardId: task-mxnhbh1g-la4mq3
nonScope: ["no edits to the panel group, designmap, tests/b5-b7 (later slots)", "no product code edits", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: c8a5db56-6d00-4206-95be-9f5e35020945
preset: backend
reqIds: [R-CHECK]
role: BACKEND
scope: [plugins/orchestrator/test/policy-gating.test.mjs, plugins/orchestrator/test/harness-seam.test.mjs, plugins/orchestrator/test/architect-consult-gate.test.mjs, plugins/orchestrator/test/delegation-basis.test.mjs, plugins/role-model/test/role-model.test.mjs, plugins/test-cases/test/acceptance-artifacts.test.mjs, plugins/test-cases/test/batch-gate.test.mjs, plugins/test-cases/test/independent-verification.test.mjs]
sessions:
  - sessionId: c8a5db56-6d00-4206-95be-9f5e35020945
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T14:18:04.122Z
---

R-LEAN debt: rewrite the first group of test files that assert on product source text into behaviour assertions or assertions through the owner's exported constants (B-37 rule). Files: plugins/orchestrator/test/policy-gating.test.mjs (import ROOT_COMMON_POLICY/ROOT_POLICY from the owner and assert its text), harness-seam.test.mjs, architect-consult-gate.test.mjs, delegation-basis.test.mjs, plugins/role-model/test/role-model.test.mjs, plugins/test-cases/test/acceptance-artifacts.test.mjs, batch-gate.test.mjs, independent-verification.test.mjs. Keep every assertion's meaning, keep the frozen file-size baseline, prove each rewritten test and the affected suites pass, and quote commands with exit codes. Short report with the remaining forbidden files listed.
