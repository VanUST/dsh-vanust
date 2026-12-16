---
id: TASK-266
kind: task
title: "docs/ARCHITECTURE.md: who issues each verdict and where authority is checked"
status: cancelled
revision: 6
createdAt: 2026-12-14T17:00:47.066Z
updatedAt: 2026-12-15T09:37:29.895Z
acceptance:
  - text: "`docs/ARCHITECTURE.md` states in the appropriate contract/invariant place who issues each verdict and where the authority is checked: the per-requirement verdict is issued by the tester role (`case_verify` on the observation record) and its role is checked by the analysis verdict gate on both confirming paths (`verdict_role_required`); the plan-completion verdict is issued by the architect role and checked at completion (`architect_verdict_role_required` under `completion_blocked`)"
    done: false
  - text: "placement respects the 24576-byte budget (currently 24518) — replace/extend the existing verdict wording in §2/§4 rather than adding a new section; no invariant dropped; `wc -c` ≤24576, `node scripts/check-documentation.mjs` exit 0, `node --test plugins/state-feed/test/feed.test.mjs` 26/26; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxniqu14-r9mrut
nonScope: ["no code, no other document", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-VERDICT]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Record in `docs/ARCHITECTURE.md` who issues each verdict and where its authority is checked: the per-requirement verdict is issued by the tester role (`case_verify` on the observation record) and the analysis verdict gate checks its role on both confirming paths (refusal `verdict_role_required`); the plan-completion verdict is issued by the architect role and is checked at completion (finding `architect_verdict_role_required` under `completion_blocked`). Fit it into the existing verdict wording; keep the file ≤24576 bytes; quote `wc -c`, `node scripts/check-documentation.mjs`, `node --test plugins/state-feed/test/feed.test.mjs`. Short report.
