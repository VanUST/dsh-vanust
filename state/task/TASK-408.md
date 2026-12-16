---
id: TASK-408
kind: task
title: "Third tester batch: coverage fix (4 cases) + drivers for 8 automatable + panel UX attempt"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:57:21.703Z
updatedAt: 2026-12-16T11:04:31.613Z
acceptance:
  - text: "FIX COVERAGE (case metadata, quick): for the four verified cases whose proofRuns were refused case_criterion_required, declare coveredCriterionIds matching the requirement's current criteria (read each case with case_get and the requirement in docs/analysis/harness-workflow.json; pass expectedRevision; keep command/checks/requirement untouched; verification must stay verified with its verdict): R-DOCSRC case obshchiy-blok-dokumentatsii-v-promptakh-profilya-generiruets → current AC-1, AC-2; R-COM"
    done: false
  - text: "NEW CASES for the 8 automatable requirements left: R-DOC, R-LANG, R-LEAN, R-SPLIT, R-CONTROL, R-AUTORESUME, R-DURATION, R-CHATLOAD (read exact criteria from the record). For each: extend an existing driver or write one under tests/ (node --test patterns; note node --test <dir> does not run files with current Node — pass files explicitly; unset NODE_TEST_CONTEXT for nested runs); ONE run asserts ALL criteria of the requirement; wrong-product red on a disposable copy (driver fails on its own check"
    done: false
  - text: "PANEL UX (7): R-UX, R-UXPANEL, R-UXPOLISH, R-UXFEEDBACK, R-UXGUIDE, R-OWNERFORM, R-NOINIT — check what browser tooling exists in the repo (package.json devDependencies, existing playwright/axe tests, tests/cases browser drivers); if an honest browser/DOM driver can be built now for the criteria (1440x900 and 390x844 layout, light/dark theme, axe, visual order, keyboard focus, forms), write ONE combined driver per requirement covering all its criteria; otherwise report per criterion exactly what"
    done: false
  - text: "all driver edits BEFORE final greens; scope: tests/ drivers + docs/cases via library; no product code edits; no docs edits; library stale 0; `node scripts/lint-case-surfaces.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0 (--write-baseline only if genuinely grown, report); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT table requirement | case | task | red | green | covered | outcome, plus not-covered list with reasons, plus the 4 coverage fixes; quote commands"
    done: false
boardId: task-mxq0n411-luuieh
chore: true
choreReason: "Debt closure continues: the first/second tester passes closed 8 of 27 (R-WAIT, R-PROSE proven at rev 308; R-DOCSRC, R-COMPACT, R-PACK, R-ATTACHINHERIT need case coverage metadata; R-LEGACYFIX, R-CHECK verified cases). The next batch fixes the 4 coverage declarations and adds drivers for the 8 automatable requirements; panel UX browser checks attempted honestly."
nonScope: ["no product code edits", "no docs/PLAN.md edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-DOC]
role: TESTER
scope: ["coverage fix on 4 verified cases + acceptance cases for 8 automatable requirements + panel UX attempt (tests/ drivers + docs/cases via library)"]
---

Third tester batch: (1) declare coveredCriterionIds on the four cases refused case_criterion_required (R-DOCSRC, R-COMPACT, R-PACK, R-ATTACHINHERIT) keeping them verified; (2) write drivers + acceptance cases for the 8 automatable requirements (R-DOC, R-LANG, R-LEAN, R-SPLIT, R-CONTROL, R-AUTORESUME, R-DURATION, R-CHATLOAD) with one-run coverage, red/green/verdict; (3) attempt the 7 panel UX requirements with available browser/DOM tooling or report exactly what is missing. Library stale 0; checks green. Short table report.
