---
id: TASK-391
kind: task
title: "Proof gaps: R-DOCTRUTH wrong-product red + AC-2 cases (R-CLOSE, R-PLANVIEW) + R-NAV/R-NAV2 assessment"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:45:59.242Z
updatedAt: 2026-12-16T09:49:57.348Z
acceptance:
  - text: "R-DOCTRUTH recovery: record a wrong-product red for case dokumentatsiya-govorit-pravdu-o-punkte-plana-ct-plan-razdel (linked task task-mxorj6z6-2p6rl6): build a disposable wrong product where the documentation surface differs (e.g. copy the tree and overlay docs/ARCHITECTURE.md + docs/TERMINOLOGY.md from the older commit 0d7efad via git archive, keeping current tests; confirm the driver fails on its own check exit 1 — NOT an import error), record it via case_run mode red redSource wrong-product"
    done: false
  - text: "R-CLOSE AC-2 (criterion: 'Plan completion is refused while a registered document is stale, and accepted after one architect pass'): check whether an existing verified case covers it (plan-completion-refused... may cover only the refusal); if the acceptance-after-architect-pass half is uncovered, add a test/case driver (tests/cases/ or existing proof test used by the case) that shows plan completion accepted after one approved architect pass and refused on a stale document; record wrong-product r"
    done: false
  - text: "R-PLANVIEW AC-2 (criterion: screen adapts to changes of tests/requirements/new plan without manual setup; stays readable on long sessions via window/collapse/filters): the plan-window/chronology code and tests exist (plugins/project-state-panel test plan-window.test.mjs, plan-screen.test.mjs; 2000-item window 0.5–0.8 ms; window ≤8 items; collapse rows; narrow list). Add/extend a case driver that exercises these behaviours through the public panel module (render a long plan projection: window bou"
    done: false
  - text: "R-NAV AC-2 and R-NAV2 AC-2 ('every extraction keeps behaviour: affected suite passes unchanged, code keeps error handling and validation; closure state is a factory contract, no module only forwards'): attempt an automatable case only if it can have a real behaviour red (e.g. a driver that verifies the affected suites pass and the closure-state factory/no-forwarding rule holds through the public module — with a targeted wrong-product break that makes it fail); if no honest behaviour red is possi"
    done: false
  - text: "keep the case library consistent: verified/stale counts, `case_list(stale)` empty, `node scripts/lint-case-surfaces.mjs` exit 0, no product code edits, no workspace docs edits, no driver edits after a case's final green (file-size baseline only via --write-baseline if strictly needed); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; report SHORT ≤30 lines: per criterion/case outcome (caseId, linkedTaskId, red runId, green runId, verdict) and what coul"
    done: false
boardId: task-mxpy3d9y-9l629j
chore: true
choreReason: "Proof pack recorded 17 proven; remaining refusals need the acceptance seat: R-DOCTRUTH wrong-product red on a docs-differing product; partial-criteria coverage cases for R-CLOSE AC-2, R-PLANVIEW AC-2 (and AC-3 assessment), R-NAV/R-NAV2 AC-2 feasibility."
nonScope: ["no product code edits", "no workspace docs edits", "no change to case requirement text / runCommand / checks", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE]
role: TESTER
scope: ["remaining proof gaps: docs wrong-product red; AC-2 cases for R-CLOSE, R-PLANVIEW; assessment R-NAV/R-NAV2 AC-2 (tests/cases, docs/cases via library)"]
---

Close the remaining proof gaps by the acceptance seat: (1) R-DOCTRUTH wrong-product red on a docs-differing copy + fresh green + verdict; (2) case covering R-CLOSE AC-2 (plan completion refused on stale doc, accepted after one architect pass) with red/green/verdict; (3) case covering R-PLANVIEW AC-2 (windowed chronology adapts to changes/new plan, readable on long sessions) plus assessment of AC-3; (4) honest assessment of R-NAV/R-NAV2 AC-2 feasibility. Report per criterion/case outcome; no product edits. Short report.
