---
id: TASK-258
kind: task
title: "Remove stale quarantine note from docs/ARCHITECTURE.md §4"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:21:13.798Z
updatedAt: 2026-12-14T17:00:47.852Z
acceptance:
  - text: "the stale quarantine sentence in `docs/ARCHITECTURE.md` §4 (the consultation check row says `architect-consult-gate.test.mjs` is quarantined and outside `make test`) now matches reality: TEST_QUARANTINE is empty and the test runs in `make test`; the row names the same checks (`contract-brief`, `batch-review-brief`, `architect-consult-gate`) without a quarantine note"
    done: false
  - text: "no other stale mention of testing quarantine remains in the file; file ≤24576 bytes (`wc -c`), `node scripts/check-documentation.mjs` exit 0; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxnhbz32-7nzc2u
nonScope: ["no other document, no code", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-CHECK]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Fix the stale quarantine note in `docs/ARCHITECTURE.md` §4: the row says `architect-consult-gate.test.mjs` is quarantined and outside `make test`, but `TEST_QUARANTINE` is empty and the test runs in `make test` (201/201). Reword the row to name the check without the quarantine note; keep the byte budget ≤24576; quote `wc -c` and `node scripts/check-documentation.mjs`. Short report.
