---
id: TASK-245
kind: task
title: "Fix the two acceptance drivers' gate wording and the state-notification board fixture; full make test"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:18:37.429Z
updatedAt: 2026-12-14T15:52:06.714Z
acceptance:
  - text: "the two acceptance drivers (`tests/acceptance-file-size.test.mjs`, `tests/acceptance-nav-gate-scope.test.mjs`) match the gate's current output (`measured 564 source files`) without hard-coding the old wording; TEST-011 and TEST-022 are re-measured (green run recorded on the working tree, red run stays the earlier wrong-product run) and the case records show verified again"
    done: false
  - text: "`tests/state-feed/state-notification.test.mjs` failure diagnosed: it compares against the live board snapshot; either the expectation is fixed so the test does not depend on a specific open row (the board changes), or the real defect is reported with its line; do not weaken the assertion"
    done: false
  - text: "`make test` runs to completion and the summary (passed/total, quarantined) or the exact remaining failing step is quoted; `lint-case-surfaces` exit 0; quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnf3hj4-debrjv
nonScope: ["no product code edits; no new cases beyond re-measuring the two", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-NAV4]
role: TESTER
scope: [tests/, docs/cases/]
---

Fix the two red drivers after the gate wording change and re-measure TEST-011 and TEST-022: `tests/acceptance-file-size.test.mjs` and `tests/acceptance-nav-gate-scope.test.mjs` parse `measured (\\d+) tracked source files` but `scripts/check-file-size.mjs` now prints `measured 564 source files` (it counts untracked sources too). Update the drivers to match, re-run them green on the working tree and update the case runs. Also diagnose `tests/state-feed/state-notification.test.mjs:339` — its expectation names `TASK-243` which the live board no longer has; fix the fixture so it does not depend on one live task row (or report the real defect with its line). Then run `make test` to completion and quote the summary. Short report.
