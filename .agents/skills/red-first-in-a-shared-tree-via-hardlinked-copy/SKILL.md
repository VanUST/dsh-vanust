---
name: "red-first-in-a-shared-tree-via-hardlinked-copy"
description: "Get red-first test evidence when other agents are editing the same tracked files: build a hardlinked /tmp copy, swap only the file(s) under proof, and never revert the shared working tree."
metadata:
  evolvedFrom: "task-mweue3kj-lxn91n (CONFIG, durability GC + /readyz backup age, 2026-11-13): red-first for db-ui/tests/test_gc_approval.py and test_readyz_backup_age.py run from /tmp/redfirst (cp -al) — red = `column \"mode\" of relation \"gc_run\" does not exist` and `KeyError: 'backup'`, green = 5 passed / 3 passed, while db-ui/api/pipeline_api.py, db-ui/config/schema_v3.sql and 18 other files were dirty from other children."
  evolvedAt: "2026-11-13T10:56:28.002Z"
---

# Red-first evidence in a shared tree, via a hardlinked copy

## When to use
You must show a test red against the pre-change code, the file is **tracked**, and the same working
tree is being edited by other agents (git status shows files you never touched as ` M`). Reverting a
file with `git show HEAD:path > path` or `git stash` would silently throw away a sibling's
uncommitted work — and the case library also demands the red run use the **exact** `runCommand`
string of the case, so you cannot invent a wrapper command for the red.

## Procedure
1. Confirm the file is tracked and that other files are dirty (evidence that the tree is shared):
   `git cat-file -e HEAD:db-ui/api/pipeline_api.py && echo tracked; git status --porcelain | head`
2. Make a hardlinked copy of the whole tree you need. Hardlinks cost no disk and a `rm` in the copy
   only drops that name:
   `rm -rf /tmp/redfirst && mkdir -p /tmp/redfirst && cp -al db-ui /tmp/redfirst/db-ui`
3. Replace ONLY the file under proof **inside the copy**, with `rm` first (writing `>` into a
   hardlinked path truncates the shared inode):
   `rm /tmp/redfirst/db-ui/api/pipeline_api.py && git show HEAD:db-ui/api/pipeline_api.py > /tmp/redfirst/db-ui/api/pipeline_api.py`
   For a schema/DDL change, do not use HEAD if a sibling also changed that file: instead strip only
   YOUR blocks from the copy (the comment banners you added), so the red isolates your change:
   python3 - <<'PY' ... src.index('-- THE OPS AUDIT LEDGER') ... write /tmp/redfirst/db-ui/config/schema_v3.sql PY
4. Run the case's exact `runCommand`, with the **copy as the working directory** so `cd <dir>` inside
   the command still resolves:
   `cd /tmp/redfirst && cd db-ui && POSTGRES_TEST_PORT=14003 python3 -m pytest tests/test_x.py -q`
   Take the real exit code (`echo ${PIPESTATUS[0]}` if you piped) and quote the failure line.
5. Prove the copy is the pre-change one before trusting the red: `grep -c '_backup_status' <copy>/...`
   must be 0, or the DDL banner must be absent.
6. Run the same `runCommand` in the real tree for the green, then `rm -rf /tmp/redfirst`. The working
   tree was never mutated; no trap or restore step is needed.
7. Record both runs with `case_verify`: `redFirst.command` must equal `runCommand` exactly, or the
   library answers `COMMAND_MISMATCH`.

## Failure it prevents
A red-first proof that either destroys a sibling's uncommitted edits (HEAD-redirect/stash in a shared
tree) or is rejected by the case library because the red was run through a different command. Also
catches the false red: `git show HEAD:` on a file a sibling already modified proves the wrong "before".
