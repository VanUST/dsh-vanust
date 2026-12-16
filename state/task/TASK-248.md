---
id: TASK-248
kind: task
title: "ARCHITECTURE truthfulness: CT-PLAN current vs target, R-LEAN invariant corrections"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:36:30.312Z
updatedAt: 2026-12-14T16:21:14.693Z
acceptance:
  - text: "`docs/ARCHITECTURE.md` states the truth about the plan: the parser emits plan items and the projection builds rows from requirements; the state journal has no `plan` record kind yet — the plan-item entity (`state/plan/<ID>.md`) is a target, not a current record kind; no owner field mask is claimed for a kind that does not exist"
    done: false
  - text: "the invariants rows and the subagent-launch sentence corrected: the author-of-case exception stated as the code has it; the consultation check marked as quarantined (excluded from `make test`) as the record shows; the launch site named `plugins/orchestrator/lib/orch-delegate-phase-c.mjs:145` instead of `orchestrator.mjs`"
    done: false
  - text: "file stays ≤24576 bytes (`wc -c`), `node scripts/check-documentation.mjs` exit 0, `node --test plugins/state-feed/test/feed.test.mjs` 26/26; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnfqe10-asa1b1
nonScope: ["no code, no PLAN.md edit, no other document", "no new requirement, no owner field", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-PROSE]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Make `docs/ARCHITECTURE.md` truthful after the ARCHITECT completion verdict: (1) rewrite the CT-PLAN sentence to separate the current contract from the target — the parser (`scripts/plan-parse-proof.mjs`, plan parser) emits plan items with named gaps and the projection builds plan rows from requirements; the state journal has no `plan` record kind and no plan-item field mask exists yet, so the plan-item entity (`state/plan/<ID>.md`) is a target the owner still decides on; (2) correct the invariants rows: the author-of-case exception as the code states it, the consultation check marked as excluded from the general run (quarantined), the subagent launch site `plugins/orchestrator/lib/orch-delegate-phase-c.mjs:145` instead of `orchestrator.mjs`. Keep the file ≤24576 bytes by replacing wrong sentences (never deleting an invariant). Quote `wc -c`, `node scripts/check-documentation.mjs`, `node --test plugins/state-feed/test/feed.test.mjs`. Short report.
