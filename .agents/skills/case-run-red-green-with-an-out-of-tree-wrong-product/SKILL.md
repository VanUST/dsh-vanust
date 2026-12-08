---
name: "case-run-red-green-with-an-out-of-tree-wrong-product"
description: "Use when an independent acceptance case must be recorded and measured red→green with case_run: where CASE_SUMMARY goes, why a git worktree is refused as the wrong product, and how to re-pin after a product change."
metadata:
  evolvedFrom: "Independent TESTER run for TASK-333 on 2026-11-27: nine cases (TEST-089..097) measured green and red; CASE_SUMMARY had to go to $CASE_SUMMARY, a same-commit git worktree was refused as wrong-product, and the panel moved 0.1.50→0.1.51 mid-run so AC-8 was re-pinned and the version had to come from package.json."
  evolvedAt: "2026-11-27T10:17:59.151Z"
---

# Record and measure an acceptance case with case_run (red → green)

Applies when you are the TESTER (or any role with the full case surface) and a task's
criteria need acceptable cases: every case must be MEASURED (green on the change) and carry
a wrong-product RED, or the taskboard/case_gate will not close the task.

## 1. Driver

- Put the driver under `tests/<initiative>/driver.mjs` — NOT `*.test.mjs`, so `make test`
  keeps running without a browser/server.
- The driver must write its result document (`CASE_SUMMARY` + named checks) to the file path
  in the environment variable **`$CASE_SUMMARY`**. `case_run` reads that file; **stdout is
  ignored**. A driver that only prints its summary is measured as "no summary" and fails.
- Keep the driver's own assertions in the summary's `checks` rows so a red shows which check
  failed.

## 2. Record the case

`case_record { title, reqId, authorRole: <your session preset, not a word you choose>,
criterionId: 'AC-n', linkedTaskId: <taskboard task-mwyr7f5u-...>, automated: true,
testPath, runCommand, surfaceFiles: [product files the driver exercises], purpose: 'acceptance' }`

- `authorRole` is checked against the calling session's preset (`AUTHOR_IMMUTABLE`).
- An automated acceptance case refuses an empty `surfaceFiles` (`SURFACE_FILES_REQUIRED`);
  list the product files whose change must invalidate the case.
- The case's `testPath` is hashed now; editing that file later makes `case_run` refuse
  `TEST_CHANGED` until you re-pin it (`case_update { id, testPath }`) or re-record.

## 3. Green

`case_run { id, mode: 'green' }` → expect exit 0 and `passed: true`.

## 4. Red against a wrong product (the trap)

A **git worktree of the same commit is refused** as the wrong-product source (the tooling
sees no product difference). Build a separate copy OUTSIDE the workspace that is its own
git repo:

```
rm -rf /tmp/<prefix>-nogit
git -C <kit> archive HEAD | tar -x -C /tmp/<prefix>-nogit   # old product bytes
# overlay the PRE-FIX product files (git show <oldrev>:path > /tmp/<prefix>-nogit/path)
cd /tmp/<prefix>-nogit && git init && git add -A && git commit -m 'pre-fix product'
```

The copy must carry **byte-identical test tooling** to the workspace (copy the driver and
any test file the case names); otherwise `case_run` refuses `WRONG_PRODUCT_TEST_MISMATCH`.

```
case_run { id, mode: 'red', redSource: 'wrong-product',
           cwd: '/tmp/<prefix>-nogit', control: 'expect-pre-fix' }
```

Expect exit 1 and the declared checks failing. Record which checks failed in your report.

## 5. Re-pin after a product change

When the product changes after a case is recorded, the surface hash / test hash goes stale:
`case_update { id, testPath }` (or re-record) and run green again. A case that is merely
`verified` but whose surface file changed is not acceptable evidence.

## 6. Gate before you report

`case_gate { taskId, implementerPreset: '<preset that did the work>' }` → `blockers: []`
and every criterion AC-n covered by a case whose author/run is not the implementer. Name
each case id, green run id and red run id in your report.

## 7. Tarball version, never a literal

If a case checks packaging, read the shipped tarball name/version from `package.json` and
require exactly one tarball per plugin; a literal version in prose goes stale on the next
repack without failing the check (and a driver pinned to a literal will measure the wrong
file).
