---
id: TASK-355
kind: task
title: "P6 follow-up: update PLAN.md (done/risks/leftovers) that DOCS guard could not edit"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:36:27.953Z
updatedAt: 2026-12-15T15:42:25.984Z
acceptance:
  - text: "PLAN.md 'What is done' table updated to post-P1/P2 state with evidence: project-state 0.1.73 projection v2 (approved+proposed items, groups, anchor, counts, link join; tests 89/89 at P1, portability 25/25), panel 0.1.149 chronology screen + plan-window (2000-item window 0.5–0.8 ms printed by the test; tests 84/84), state-feed 0.39, orchestrator 0.151, chain header rollout (check-chain 55 pass 1 frozen; 25 plugins repacked), inline-docs baseline 0; the 'Not there' paragraph replaced by the curren"
    done: false
  - text: "PLAN.md gains 'Risks and what would break': projection v2 without the panel is refused by an old panel; completion fingerprint includes only approved items so showing proposed does not change it; a missing link shows 'link unresolved' and the item stays proposed; budgets are test targets — 2000-item window measured 0.5–0.8 ms, 500-item repaint ≤100 ms not measured; the 236 px card fits two lines of ≤26 chars with '…'; compaction limits are per provider+model (R-COMPACT: all Codex 0.8 → 78 464 to"
    done: false
  - text: "PLAN.md gains 'Leftovers from the earlier programme' with each row marked OPEN or DONE with its evidence (from 2026-12-15): (1) G1–G3 chain header rollout — DONE (55 pass, 1 frozen plugins/project-state/index.mjs; 25 plugins repacked); the header for that one frozen module is still open; (2) Z3 scope budget — design ARCH-SCOPE-1 recorded (record rev 279), implementation S1 taskboard in progress, S2 orchestrator + S3 docs open; (3) 3.3 wall-clock duration — DONE (R-DURATION: 173 sessions, totalMs"
    done: false
  - text: "`node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0 (if some parallel plugin files are over baseline, name them — do not touch them); `node scripts/check-portability.mjs` quote (parallel tasks may be mid-flight — name them if red); no docs/ARCHITECTURE.md edit (budget 24576); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxov69p3-dcxzq9
nonScope: ["no edits to docs/ or code", "no registration of PLAN.md in docs/INDEX.md", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DOCTRUTH]
role: BACKEND
scope: [PLAN.md]
---

Finish PLAN.md upkeep (P6) that DOCS could not do because the docs guard refuses non-registered files: update the 'What is done'/'Not there' rows to the post-P1/P2/chain/inline/3.3/R-COMPACT state with evidence, add 'Risks and what would break' and 'Leftovers from the earlier programme' (open/done per row), mark P1/P2 done in the remaining-work list. PLAN.md only; checks quoted. Short report.
