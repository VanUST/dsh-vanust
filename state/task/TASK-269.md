---
id: TASK-269
kind: task
title: "docs/ARCHITECTURE.md: verdict role from session, authority before objection"
status: cancelled
revision: 6
createdAt: 2026-12-15T09:37:29.015Z
updatedAt: 2026-12-15T13:54:42.385Z
acceptance:
  - text: "`docs/ARCHITECTURE.md:46` boundary sentence extended inside the existing verdict wording: the plan-verdict author role comes from the harness session when recorded (a patch naming a role is not trusted; wrong session refused `architect_verdict_role_required`); the per-requirement verdict authority is checked before approval or objection is considered (non-tester objection → `verdict_role_required`, tester objection → `verdict_objection`)"
    done: false
  - text: "file ≤24576 bytes (now 24570 — replace/compress words; drop no invariant); `node scripts/check-documentation.mjs` exit 0; `node --test plugins/state-feed/test/feed.test.mjs` 26/26; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxoicki4-hrybg3
nonScope: ["no code, no other document", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-VERDICT]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Extend the verdict boundary in `docs/ARCHITECTURE.md` (the sentence at :46): the plan-verdict author role comes from the harness session when recorded (a role named by the patch is not trusted; wrong session refused `architect_verdict_role_required`), and the per-requirement verdict authority is checked before approval or objection is considered (non-tester objection refused `verdict_role_required`; tester objection gives `verdict_objection`). Keep the file ≤24576 bytes by compressing words, no invariant dropped; quote `wc -c`, `node scripts/check-documentation.mjs`, `node --test plugins/state-feed/test/feed.test.mjs`. Short report.
