---
name: "verify-clean-code-search-index-provenance"
description: "Gate a Serena/Octocode code-search benchmark on clean index provenance before any model run: enumerate indexed files, validate every path against git HEAD, remove generated index contamination, and prove hooks/tool usage from session logs."
metadata:
  evolvedFrom: "task-mwbw9fvd-jx4awm (dsh-kit code-search benchmark): 138-file store had untracked .serena/project.yml; removing generated .serena/ and reindexing pruned it to 137 while printing \"skipping reindex\"; proof/composition gates ran before the adoption pair; Octocode was offered but had 0 calls while Serena had 8; hooks showed 3 deny -> retry pass."
  evolvedAt: "2026-11-11T10:39:33.338Z"
---

# Verify clean code-search index provenance

Use when a benchmark compares an agent with/without an Octocode/Serena code-search tool and a reviewer
has challenged whether the index matches the pinned repository revision.

## 1. Enumerate the real store, do not trust "complete" logs

Run from the pinned worktree with the benchmark-owned store:

```bash
XDG_DATA_HOME=<bench>/xdg OCTOCODE_CONFIG_PATH=<kit>/profile/octocode-config.toml \
  /path/to/octocode index --list-files
```

- Call the direct binary, not `npx`: `npx --no-install octocode` can fail with
  `npx canceled due to missing packages ... ["octocode@1.x"]` even when the binary is installed.
- `octocode index --list-files` prints every file in `code_blocks`, `text_blocks` and
  `document_blocks` (`📄 <path>` lines). Extract the unique set.

Validate every path against the commit, not just the working directory:

```bash
git -C <worktree> ls-tree -r --name-only HEAD   # compare each indexed path
```

A path that exists on disk but not in HEAD is contamination even if the worktree is otherwise pinned.

## 2. Remove generated-state contamination and re-index

Untracked generated state (e.g. Serena's `.serena/project.yml`) can be indexed because the indexer
walks the worktree. Remove it and reconcile:

```bash
rm -rf <worktree>/.serena      # only if it is generated tool state, never source
cd <worktree> && XDG_DATA_HOME=... OCTOCODE_CONFIG_PATH=... octocode index
```

**Trap:** the incremental indexer may print `No commit changes since last index, skipping reindex`
and `0 of 0 files processed`, yet it still prunes the now-missing file. Verify with fresh counts
(`octocode stats` and `--list-files`) instead of trusting that message; a 138 -> 137 drop confirms it.
The reindex is seconds, not a full rebuild.

**Trap:** `octocode stats` captured before cleanup keeps showing the old count. Re-run it after.

## 3. Prove the semantic query

Run one real query with the same `XDG_DATA_HOME`/`OCTOCODE_CONFIG_PATH` and parse every returned
`File: <path>` header. Save the raw output plus a JSON with `in_head` / `on_disk` per path. Require
`all_in_head: true` before any model run.

## 4. Gate the agent runs

Before starting models:

- Proof command on the separate offline log: exact required tool names present, route correct.
- `dsh headless --patch common --patch mcp --patch hooks --dump-config`: exit 0, empty stderr, and
  the composed tree contains the MCP clients, hooks row and pinned model.
- Let the runner re-check each task's own `request/header` tools after the fact.

## 5. Prove adoption from the session logs, not from availability

After the runs, decode with `zstd -dc` (appended frames) and count:

- `tool/call` by name — availability is not adoption. Report zero counts honestly (e.g. Octocode offered
  but never called).
- `hook/invoked` / `hook/result` decisions. A real hook proof has `decision: "deny"` followed by a
  retried call that returns `pass`; a deny string appearing once may only be the reminder text.
- `user/message` with `source.kind = "hooks-claude-code"` proves SessionStart activation.

Also confirm `repository-before.json` and `repository-after.json` aggregates match across arms, and
that generated `.serena/` is excluded from the hash (Serena recreates it during a run).

## Failure this prevents

Publishing a semantic retrieval comparison whose index silently contains files that are not in the
pinned commit, or scoring an "enhanced" arm whose extra tools were never actually offered or never
actually called.
