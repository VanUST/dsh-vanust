---
name: "commit-by-path-in-a-shared-dirty-tree"
description: "Use when committing in a tree where several agents are mid-edit: stage by explicit path, read back the staged set, and prove the siblings' files stayed uncommitted."
metadata:
  evolvedFrom: "autolabel_pipeline, 2026-11-17: commit 0d9148e8 recorded the owner's nine UI rulings while 50 files from other roles were mid-edit; path-scoped staging kept them out and `git status --porcelain | wc -l` = 50 after the commit proved it. The alternative risk was named by the DOCS child itself: \"if anyone runs git add -A next, those mid-edit changes will land in a commit with no review\"."
  evolvedAt: "2026-11-17T12:33:10.535Z"
---

# Commit one agent's files while other agents are mid-edit

A workspace where several agents write at once leaves dozens of dirty, untracked and half-finished files in one tree. `git add -A`, `git commit -a` or a bare `git commit` will put everyone's unreviewed work into your commit, under your message, and the author of the half-finished file will not know it shipped.

## The procedure

1. **List what is dirty before you stage anything.** `git status --porcelain | wc -l` and `git status --porcelain` — note the count. In a shared workspace a count in the dozens is normal, not a sign of your own mess.
2. **Stage by path, never by pattern.** Name every file on the command line:
   ```
   git add path/one path/two path/three
   ```
   Do not use `-A`, `-a`, `.`, `--all`, or a directory that another agent owns.
3. **Read the staged set back before committing.** `git diff --cached --name-only` must print exactly your files. If it prints more, `git reset` and redo step 2 — do not commit and explain afterwards.
4. **Commit with only the message** (the paths are already staged). Name the change, not the file.
5. **Prove the others survived.** After the commit:
   ```
   git status --porcelain <your paths>     # empty = committed
   git status --porcelain | wc -l          # still the count from step 1, minus your files
   ```
   Quote both lines. A commit that silently took a sibling's work looks exactly like a successful one.

## Why it matters

The damage is invisible in the commit itself: the sibling's file was valid Python, so nothing fails, and the change ships inside a commit whose message describes something else. The next person reads that message and attributes the change wrongly. Step 5 is the only cheap detection.

## Traps

- **A staged index left over from an earlier attempt** already holds files you did not name this time. Step 3 catches it; run `git diff --cached` even when you are sure.
- **`git add <dir>`** looks path-scoped but pulls in every sibling file under it. Name files.
- **Untracked deliverables are the most likely loss**: a report that only exists on disk disappears on a clean checkout — commit it in the same pass that creates it.
- **A local author identity is fine** (`git -c user.name=… -c user.email=…`) but say so in the report; a repo with a convention should be told what identity was used.
