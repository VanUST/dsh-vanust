---
id: TASK-256
kind: task
title: "R-LEAN audit: tests reading implementation text vs behaviour; stale quarantine row"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:18:43.289Z
updatedAt: 2026-12-14T16:31:38.498Z
acceptance:
  - text: "audit result: every test/check in `tests/`, `plugins/*/test/`, `scripts/*proof*` that reads a product source file as text (fs.readFile/regex on .mjs/.js product code) is listed with file:line and classified — contract check through an imported constant from the owner module (allowed, B-37) vs a text-scan of implementation detail (forbidden) — or the audit reports none found for a directory it scanned"
    done: false
  - text: "each forbidden scan is either fixed here to assert behaviour/import an exported constant (test-side only, proven by running the suite) or reported with the smallest proposed fix and the reason it was not fixed here"
    done: false
  - text: "`make test` (or the affected suites plus `test-all --only`) remains green after any fix; quote commands with exit codes; report SHORT: ≤25 lines with the classification table summary"
    done: false
boardId: task-mxnh8qyi-vpk9z5
nonScope: ["no product code edits", "no docs edits (report the stale row; DOCS handles it)", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: [tests/, plugins/, scripts/]
---

R-LEAN manual audit (the ARCHITECT completion verdict debt): find every test or check under `tests/`, `plugins/*/test/` and `scripts/*proof*` that reads a product source file as text instead of asserting behaviour, classify each against the B-37 rule (allowed when it imports an exported constant or checks an owner-declared policy/text; forbidden when it scans implementation detail), fix the safe test-side ones and prove the suite stays green, report the rest with the smallest fix. Also report whether the docs/ARCHITECTURE.md §4 row still marks the consultation check as quarantined now that TEST_QUARANTINE is empty. Read-only for product code. Short report.
