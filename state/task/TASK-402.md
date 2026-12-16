---
id: TASK-402
kind: task
title: "Close the 27 debt requirements in one tester run: cases + wrong-product red + green + verdicts"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:45:58.736Z
updatedAt: 2026-12-16T10:54:04.369Z
acceptance:
  - text: "take the exact list of unverified requirements from docs/analysis/harness-workflow.json (27 requirements: read them; changes since rev 307 are none, record ready). For EACH unverified requirement: read its acceptance criteria (ids AC-1.. or unnumbered positional), find the existing automated check in the tree (tests/, plugins/*/test, scripts/*proof*.mjs, tests/cases/), and produce ONE acceptance case whose single run covers ALL criteria of that requirement (if existing cases cover only part, ext"
    done: false
  - text: "for each new/extended case: record a WRONG-PRODUCT red (FR6 — negative-control is refused; use a disposable copy where the product behaves wrong: overlay an older commit product (git archive 0d7efad) with current tests, or a targeted break of the behaviour in a copy; confirm the driver fails on its own check exit 1, not an import/environment error), then a fresh green on the current tree (exit 0), then a case_verify verdict naming requirement+case+green runId; do all driver edits BEFORE the fina"
    done: false
  - text: "requirements known hard: R-PLANVIEW AC-3 (design document — if no honest behavior red is possible, report as 'criterion not automatable' with what you tried; do NOT fake it), R-NAV AC-2 and R-NAV2 AC-2 (behaviour-preserving extractions; try an honest driver that runs the affected suites and checks the public module contracts — if no honest wrong-product red exists, report it instead of faking), R-SEAT/R-WAIT (cases exist with verdicts; their criteria may need one combined run each covering all c"
    done: false
  - text: "at the end report SHORT ≤40 lines table: requirement | caseId | linkedTaskId | red runId (wrong-product) | green runId | covered criteria | status; and a list of requirements/criteria you could not cover honestly with reason; counts: case library verified/stale/unverified, `case_list(stale)` result, `node scripts/lint-case-surfaces.mjs` exit 0, `node scripts/check-file-size.mjs` exit 0 (update baseline via --write-baseline only if a driver genuinely grows and report it); NEVER touch/stop :3080/:"
    done: false
boardId: task-mxq08hzv-q11w41
chore: true
choreReason: "Owner instruction 2026-12-16: close the 27 debt requirements in one tester run ('закрой 27 долговых требований одним прогоном тестер'); debt 27 blocks new L1/L2 tasks (debt_limit). The tester seat writes/refreshes the missing acceptance cases with wrong-product red, fresh green and verdicts so the record can mark them proven."
nonScope: ["no product code edits", "no docs/PLAN.md edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CONTROL]
role: TESTER
scope: ["acceptance cases for the 27 unverified requirements (tests/ drivers + docs/cases via library)"]
---

Close all 27 unverified (debt) requirements in one tester run: for each unverified requirement in docs/analysis/harness-workflow.json, produce one acceptance case (driver + case record) whose single run covers all its criteria, linked to a traced non-tester implementing task, with wrong-product red, fresh green and case_verify verdict; report honestly any criterion that cannot be automated (do not fake). Keep the case library consistent (stale 0, lint-case-surfaces/check-file-size green). Short table report.
