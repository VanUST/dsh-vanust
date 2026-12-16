---
id: TASK-426
kind: task
title: "DOCS: refresh PLAN.md to rev 324 (31 proven / 15 deferred) + register PLAN.md in docs/INDEX"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:45:42.926Z
updatedAt: 2026-12-16T12:00:54.468Z
acceptance:
  - text: "Register PLAN.md in docs/INDEX.md (add a row with purpose, owner/writer role per the registry format, so the plan is a registered document written by the DOCS seat) — the docs preset may write registered documents; then update PLAN.md: lines 28-31 (proof summary), 57 (Leftovers 'Proving the record'), 148 (P6 upkeep) to the current state from docs/analysis/harness-workflow.json rev 324: 46 requirements — 31 proven, 15 deferred by the owner on 2026-12-16 with ownerQuote 'принять батчем все 15' and"
    done: false
  - text: "keep the design sections/answers/leftovers facts intact, only refresh stale status lines; no other files edited; verify `node scripts/check-documentation.mjs` exit 0, a link check on PLAN.md 0 dead anchors, `node scripts/check-file-size.mjs` exit 0; docs registry staleness: if a state/views/docs.json projection exists regenerate/check via the repo's documented way or report that it needs the state command; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤12 lines with"
    done: false
boardId: task-mxq2dad8-6usu4b
chore: true
choreReason: "Final astra review FAIL: PLAN.md still reports rev 307 / 19 proven / 27 unverified instead of 31 proven / 15 deferred; DOCS must refresh the rows and register PLAN.md in docs/INDEX.md (astra instruction)."
nonScope: ["no edits outside docs/INDEX.md and PLAN.md", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [docs/INDEX.md, PLAN.md]
---

Refresh PLAN.md proof-status rows to the record (rev 324: 31 proven, 15 deferred by owner, 0 unverified; 56 cases 49 verified) and register PLAN.md in docs/INDEX.md; checks green. Short report.
