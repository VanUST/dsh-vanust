---
id: TASK-344
kind: task
title: "P6: PLAN.md done/risks + old-programme leftovers + GUIDE row"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:20:42.465Z
updatedAt: 2026-12-15T16:01:35.164Z
acceptance:
  - text: "PLAN.md 'What is done' table reflects P1 and P2 with evidence (project-state 0.1.70 projection v2, tests 89/89, check-portability 25/25; panel 0.1.147: validatePlan 2/1, plan-window (2000-item window 0.5–0.8 ms printed by the test), chronology screen; tests 82/82); the 'Not there' paragraph is replaced by the current state (v2 projection is written, panel reads it, the live workspace plan.json is still v1 until the deploy regenerates views)"
    done: false
  - text: "PLAN.md gains a short 'Risks and what would break' list: projection v2 shipped without the panel would be refused by an old panel; completion fingerprint includes only approved items so showing proposed does not change it; a missing link shows 'link unresolved' and the item stays proposed if never approved; the budgets are test targets — the 2000-item window was measured 0.5–0.8 ms, the 500-item repaint ≤100 ms was not measured; the 236 px card fits two lines of ≤26 chars with '…' instead of two"
    done: false
  - text: "PLAN.md gains a 'Leftovers from the earlier programme' section (nothing silently dropped by the rewrite): (1) G1–G3 rollout — only proof-guard carries the ACCEPTS/PROOF header (first slice), 65 modules carry only the four-field module block; (2) Z3 scope budget in the delegation brief (expected files/net lines at close) not built; (3) 3.3 wall-clock duration not recorded by session analysis (only tool calls/share measured); (4) data repair: 5 broken requirement refs R-1..R-6, 211 cancellations w"
    done: false
  - text: "docs/GUIDE.md:135 row for PLAN.md rewritten to the current role (one plan of record at the repo root, current model + remaining steps P3–P6; live state belongs to state/views), no stale 'waves' text; docs/INDEX.md dates updated if a registered doc changed; `node scripts/check-documentation.mjs`, `node scripts/check-file-size.mjs`, `node scripts/check-portability.mjs` exit 0; `docs/ARCHITECTURE.md` untouched (budget 24576); no restart/stop of :3080/:3081/:3082; no commit; report SHORT ≤15 lines"
    done: false
boardId: task-mxoulque-j416vd
nonScope: ["no code edits", "no edits to docs/ARCHITECTURE.md", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [PLAN.md, docs/GUIDE.md, docs/INDEX.md]
---

P6 upkeep of the plan and its docs after P1/P2: update PLAN.md 'What is done'/'Not there' to the post-P1/P2 state, add the omitted risks (completion fingerprint, budgets were targets, card title clamp), and add a 'Leftovers from the earlier programme' section listing the old plan's open items (G1–G3 rollout, Z3, 3.3 wall-clock, data repair, B-41 driver, frozen inline-doc modules, proving of requirements, unconfirmed drafts) so nothing is silently dropped; fix the stale docs/GUIDE.md:135 row about PLAN.md. Keep checks green. Short report.
