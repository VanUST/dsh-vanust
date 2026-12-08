---
name: "task-close-journal-mismatch-after-child-settle"
description: "task_close refuses TASK_JOURNAL_MISMATCH after a settled child's row was moved to review by the runtime: make one structured task_update first, then close — and put the full result summary in the update, not in the close."
metadata:
  evolvedFrom: "Session 2026-11-24 (dsh-kit): task-mwufiz15-ssm9v7, task-mwufwnu6-de94us, task-mwug7rbp-m2ryf5 — three closes refused in a row before the fix was found."
  evolvedAt: "2026-11-24T08:47:56.462Z"
---

# Close a DSH task the runtime already moved

## When you hit it

`task_close` answers:

```
{"ok":false,"code":"TASK_JOURNAL_MISMATCH",
 "message":"task … changed after its last journal event (create at …) and no write recorded the change"}
```

on a task whose child settled fine and whose row already reads `review`. Cause: when a child settles, the
runtime moves the row (`open`/`active` → `review`) and appends timeline notes **without a journal write**, so the
ledger's last event is still `create` while the row's revision has advanced.

`task_note` does NOT clear it. Neither does retrying `task_close` with more fields. Deleting and re-creating the
task does — and throws away the timeline the human is watching. Do not.

## The fix, in order

1. Read the current revision (`task_get`, or the `revision` in the refusal's `task` field).
2. One **structured** write records the journal event. Call `task_update` with:
   - `id`, `expectedRevision` = the revision you just read,
   - `status: "review"` (it already is; this is what makes the write structured),
   - the **full** `resultSummary` — `task_close` never rewrites a summary that already exists, so the summary
     belongs here, not in the close.
3. Now `task_close` with the fields still missing: `resultEvidence` (at least one), `resultRisks`,
   `resultDecisions`. It fills only empty fields and flips the status to `done`.
4. Confirm with `task_get`: `status: done`, `result.evidence` non-empty.

## If the close is then refused by the analysis gate

`analysis: task … is the last outstanding task for requirement "FR6" …, which is still planned` — that is a
different gate; follow `close-dsh-tasks-against-the-analysis-gate`. Two facts measured on this kit:

- `requirements` and `trace` are replaced **wholesale**: resend every row, not just the changed ones.
- A requirement the work did prove by a command, but with no formal red→green TEST pair, closes as `deferred`
  with the evidence in `trace[].tasks[].evidence` and a reason that says it was implemented and verified by a
  proof — that is the convention this repo already uses (`docs/analysis/independent-verification.json`), not a
  lie about the work.
- A trace row with `status: "deferred"` needs its own `reason` field or readiness fails
  (`deferred_without_reason`); a requirement change also creates a pending impact — clear it by passing
  `resolveImpacts: "all"` as a **top-level** argument (inside `patch` it is refused `unknown_field`).

## Why it matters

Three closes in one session were refused before this was written down; each retry costs a full step of context,
and the temptation is to re-create the task, which loses the record the board exists to keep.
