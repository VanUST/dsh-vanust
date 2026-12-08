---
name: "guard-attribution-excludes-runtime-writes"
description: "A guard refuses an agent's row because a runtime-written file (journal, scratch) changed during its shell: exclude runtime paths from the manifest and from judging old hits, keep real edits blocked."
metadata:
  evolvedFrom: "session 0d0084d4-84fd-49b3-adc2-027b764caf26, dsh-kit: task-mwxc5sa7-mhya5k refused with product_shell_violation naming state/events.jsonl; fixed in plugins/proof-guard 0.1.10 and plugins/taskboard 0.1.86, commits be7740f and 4dc9232"
  evolvedAt: "2026-11-26T09:40:49.698Z"
---

# A guard that attributes file changes to a role must not count what the runtime writes

## Symptom

A verification or acceptance row cannot be closed:

```
product_shell_violation: the shell driven by session <id> changed product file(s)
that this role may not edit (state/events.jsonl); … the row cannot be accepted
```

The role never touched that file. The harness did: the project journal, the
projections and the scratch directory are written by the runtime on every turn,
while the guard is watching the shell.

## The mechanism, not the symptom

Such a guard usually hashes a manifest before and after a shell call and attributes
every difference to that session. The manifest is usually "tracked files outside the
role's own roots" (`docs/cases/`, `test/`, `tests/` in this kit). A live journal is
tracked, so any append during the shell window lands in the diff.

## Fix in two places, not one

1. **Classification.** Give the guard a second root set — the runtime-owned paths —
   and filter it out when the manifest is built:
   ```js
   export const RUNTIME_ROOTS = ['state/', '.dsh/']
   // in productManifest: filter p => !isRuntimePath(p) && !owned(p)
   ```
   Keep the exclusion narrow: deliverables a role writes on purpose (`reports/`,
   `docs/`) stay in the product surface, or the guard stops protecting anything.
2. **Judging what is already recorded.** The violation file is append-only evidence;
   do not delete the entry to unblock the row. Judge the hit by its remaining files:
   a hit that names only runtime paths is not a violation, and a hit that mixes the
   journal with a real source file still refuses and must name only the source file.

## Proof both directions

- The real recorded hit (journal only) → close returns `ok: true`.
- The same hit plus `src/app.mjs` → still `product_shell_violation`, `files: ['src/app.mjs']`.
- Unit tests: a manifest whose only change is the journal yields no violation; a product
  edit is still recorded when the journal changed in the same shell.
- Red first against the pre-fix bytes: the new tests fail there.

## Traps

- The runtime-root list will be duplicated if the plugins do not import each other
  (here `proof-guard.mjs` and `taskboard.mjs` both hold it); note that they are a pair.
- The fix lives in the tree before it is installed: the running server keeps the old
  plugin in memory, so the same row keeps refusing until a reload. Say that instead of
  deleting the record.
- An acceptance test that is committed but not enumerated by the gate protects nothing:
  wire the directory into the runner (here `tests/**/*.test.mjs` became its own group and
  a missing or empty directory refuses the run).
