---
name: "red-first-evidence-against-untracked-previous-code"
description: "Get a real red-first test run against the previous version of an untracked source file without deleting it: check git tracking first, never redirect `git show HEAD:path` into the working file, swap with a trap and restore."
metadata:
  evolvedFrom: "Session task task-mwdimz5h-nslom7 (IMPL-PREPROCESSING): tools/dataset/frame_selection.py is untracked; `git show HEAD:... > file` emptied it, after which pytest reported ImportError on SelectionConfig. Restored from a /tmp backup, reconstructed the old module in /tmp, swapped with a trap, captured red exit 2, regenerated before/ artefacts, and green 12/12 after restore."
  evolvedAt: "2026-11-12T12:51:51.243Z"
---

# Red-first evidence against untracked previous code

Use when a task needs "watch the new test fail against the old implementation" and the file you replaced is **not tracked by git**.

## The trap that costs the file

`git show HEAD:tools/x.py > tools/x.py` **truncates the working file before git fails**. If the path is untracked, git exits 128 and leaves an empty file — every later test fails with a misleading `ImportError`/`SyntaxError`, and the new implementation is gone unless you have a copy.

## Procedure

1. Test tracking before doing anything:
   ```bash
   git ls-files --error-unmatch tools/dataset/frame_selection.py
   echo "[exit $?]"        # 1 = untracked -> never `git show > path`
   ```
2. Preserve the current file and obtain the previous one:
   ```bash
   cp tools/x.py /tmp/new_x.py
   # old source: the transcript/read-tool output, a /tmp copy, or the stale .pyc timestamp
   # write it to /tmp/old_x.py (verify: grep -c "<old symbol>" /tmp/old_x.py)
   ```
3. Swap with an automatic restore, run the red suite, then restore in the same shell:
   ```bash
   trap 'cp /tmp/new_x.py tools/x.py' EXIT
   cp /tmp/old_x.py tools/x.py
   python3 -m pytest tests/test_x.py -q -k "case1 or case2"; echo "[red exit $?]"
   cp /tmp/new_x.py tools/x.py; trap - EXIT
   grep -c "<new symbol>" tools/x.py     # 0 means the swap silently failed
   ```
4. Quote the red output verbatim. An `ImportError: cannot import name '<new symbol>'` is a legitimate red: the new contract does not exist in the old code. If the test module imports only the public selector, you can also get assertion-level red.
5. Run the old **product CLI** once into a `before/` directory to regenerate the artefacts the new behaviour changes, then run the new one into the sibling directory. That gives product-level before/after evidence, not only a test verdict.
6. Run green on the restored file and keep both exit codes in the result/case record (`redFirst.exitCode != 0`, `evidence.exitCode == 0`).

## Failure it prevents

- Emptying an untracked implementation with a failed `git show` redirect.
- Shipping a "red-first" run that actually tested an empty module (ImportError on `SelectionConfig`, not on the new behaviour).
- Forgetting to restore and running the final suite against the old code.
