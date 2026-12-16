---
id: TASK-222
kind: task
title: "Fix check-prompt-budget reader after the policy moved to orch-policy.mjs"
status: cancelled
revision: 6
createdAt: 2026-12-14T13:32:11.098Z
updatedAt: 2026-12-14T13:33:35.174Z
acceptance:
  - text: "`scripts/check-prompt-budget.mjs` reads the policy constants from their owner module (`plugins/orchestrator/lib/orch-policy.mjs`: ROOT_POLICY, CHILD_POLICY and whatever the block reader uses) instead of looking for `const` in `orchestrator.mjs`, so a policy edit is measured by the gate again"
    done: false
  - text: "`node scripts/check-prompt-budget.mjs` exits 0, prints the same max (≤4800 B, 11 prefixes), and a temporary probe proving it reads the module (e.g. the reported orchestrator prefix bytes include the ROOT_POLICY text) is quoted"
    done: false
  - text: "no other file changed; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxnbaoau-x82lh0
nonScope: ["no policy text change", "no other script", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PROSE]
role: BACKEND
scope: [scripts/check-prompt-budget.mjs]
---

Fix the stale reader in `scripts/check-prompt-budget.mjs`: after the orchestrator extraction the policy text lives in `plugins/orchestrator/lib/orch-policy.mjs` (ROOT_POLICY, CHILD_POLICY), but the check still searches `orchestrator.mjs` text for the const declarations and so measures prefixes without the policy blocks. Make it read the owner module (import its exports, as the other text checks do after B-37), then run it and quote the output (max ≤4800 B, 11 prefixes) and one probe showing the orchestrator prefix includes the ROOT_POLICY text. Short report.
