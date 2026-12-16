---
id: TASK-406
kind: task
title: "Second tester batch: close the automatable remainder of the 21 debt requirements"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:54:04.040Z
updatedAt: 2026-12-16T10:57:22.986Z
acceptance:
  - text: "second tester batch over the AUTOMATABLE remainder of the 21 still-unverified requirements from docs/analysis/harness-workflow.json rev 307: R-DOC, R-LANG, R-LEAN, R-SPLIT, R-CONTROL, R-CHECK, R-LEGACYFIX, R-AUTORESUME, R-DURATION, R-CHATLOAD (10) and the panel/UX requirements R-UX, R-UXPANEL, R-UXPOLISH, R-UXFEEDBACK, R-UXGUIDE, R-OWNERFORM, R-NOINIT (7). For each: read its exact criteria, write or extend ONE driver under tests/ (existing test harness patterns: node --test, plugins/*/test, test"
    done: false
  - text: "SKIP the four criteria that are honestly non-automatable as behaviour and report them explicitly (do not fake): R-PLANVIEW AC-3 (architect design document), R-NAV AC-2 and R-NAV2 AC-2 (behaviour-preserving extractions history — no gate; try only if an honest wrong-product red exists), R-SEAT AC-2 (tester procedure); also for R-NAV/R-NAV2/R-SEAT the remaining behavioural criteria can be covered in one combined run if the non-automatable one is reported separately — state clearly what remains unco"
    done: false
  - text: "panel browser criteria (1440x900 and 390x844, light+dark theme, axe, visual order): build the lightest honest driver available in this environment (e.g. existing DOM/jsdom tests in plugins/project-state-panel/test, or a node browser driver if installed — check; if a criterion truly needs a browser run that cannot be built here, report it with what you tried and do not fake it)"
    done: false
  - text: "do not edit product code (plugins/** implementation, scripts/check-*); drivers only under tests/ and docs/cases via library; if check-file-size baseline must grow via --write-baseline report it; keep library stale 0; `node scripts/lint-case-surfaces.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT table requirement | case | task | red | green | covered criteria | outcome + list not covered with reason; quote comman"
    done: false
boardId: task-mxq0iuc8-i4ove4
chore: true
choreReason: "Owner instruction: close the 27 debt requirements in one tester run. The first pass verified 6; 21 remain unverified (debt blocks L1/L2 fixes and the owner wants them closed). The second tester batch covers the automatable remainder with new drivers/probes, and names the non-automatable criteria honestly."
nonScope: ["no product code edits", "no docs/PLAN.md edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CONTROL]
role: TESTER
scope: ["acceptance cases for the remaining 21 unverified requirements (tests/ drivers + docs/cases via library)"]
---

Second tester batch over the 21 still-unverified (debt) requirements: cover the automatable ones with one combined-run acceptance case each (driver under tests/, wrong-product red, fresh green, case_verify verdict, traced non-tester task); report honestly the non-automatable criteria and any browser check that cannot be built; keep the case library consistent. Short table report.
