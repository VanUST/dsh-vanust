---
name: "proof-guard-blocks-test-edits-without-a-marker"
description: "Editing any test file in this autolabel repo: the deployment's proof-guard refuses the edit unless the edited text itself contains PROOF:, Behavior: and Fails when: - add the block in the FIRST edit or lose a retry."
metadata:
  evolvedFrom: "Two sessions on 2026-11-17 in the autolabel_pipeline workspace: mask/reject-reason task reported «the deployment's autotest-write guard refused my edit (no human asked for tests)»; the test-suite task discovered the actual mechanism - proof-guard.mjs checks new_string for PROOF:/Behavior:/Fails when:, and adding the block made the authorised edit pass. Recorded in task task-mwkqdpdk-vptx1z as a trap for the next session."
  evolvedAt: "2026-11-17T13:33:32.903Z"
---

## When this bites

Any edit to a file under `tests/` in this workspace may be refused by the deployment's
`proof-guard.mjs` hook. The refusal reads like a blanket ban on touching tests, so the
natural reading is "I am not allowed to edit this" and the agent either stops or asks.

**It is not a ban.** The guard scans **the text of the edit you are submitting**
(`new_string`), not the file on disk. If that text contains the literal markers below,
the edit is allowed. Two sessions in a row lost a retry to this before it was written down.

## The markers

The first edit to each test file must contain, anywhere in the submitted text:

```
PROOF:      <what this test proves, in one line>
Behavior:   <the product behaviour under test>
Fails when: <what would make it red - the specific wrong behaviour>
```

A plain `PROOF:` line is enough to pass the guard; all three are what makes the block
worth keeping. After that first edit, later edits to the same file pass.

## Procedure

1. Before editing a test file, draft the `PROOF:` block as a comment **in the same edit
   as the change** - do not try the change alone first and add the block after a refusal.
2. Submit one edit containing both the block and the change.
3. Verify the change landed (`git diff <path>` or re-read the file), then continue with
   ordinary edits - the marker requirement is per-file, satisfied once.

## Why the block is not ceremony

It forces the author to name what would make the test fail. A test whose `Fails when:`
cannot be written is a test that restates its own setup - the same defect class the repo
keeps removing. Keeping the block is cheaper than rediscovering it.

## Failure it prevents

`proof-guard` refusal on an authorised edit, read as "tests are off limits", which ends a
session one edit short of done. Observed twice on 2026-11-17 in the same workspace: once as
a stop-and-ask, once as a wrong diagnosis that the guard was a blanket ban.
