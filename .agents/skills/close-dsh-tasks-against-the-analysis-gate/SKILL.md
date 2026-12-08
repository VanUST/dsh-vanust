---
name: "close-dsh-tasks-against-the-analysis-gate"
description: "When task_close is refused by the Analysis Gate (requirement planned / trace without evidence / trace_task_removal): one upsert proving requirement + task evidence, all arrays wholesale, close before the next delegation on the same role."
metadata:
  evolvedFrom: "Session 2026-11-16, dsh-kit designmap redesign: refused closes on task-mwj4d9ka (FR-3), task-mwj64d96 (FR-3 evidence), trace_task_removal on task-mwj6dnbp; resolved by resending requirements+trace with evidence, closing each milestone task before delegating the next BACKEND/UX task."
  evolvedAt: "2026-11-16T11:44:21.143Z"
---

# Close a DSH task against the Analysis Gate

In a workspace running the analysis contour, `task_close` is refused unless the
requirements the task is traced to are *proven with task evidence*. The refusals are
named, but each fix costs a full-record write, so plan the proof per milestone instead
of discovering the gate at the end.

## What you will see

Two refusals, both from `task_close`:

1. `analysis: task "T" is the last outstanding task for requirement "FR-3" in
   "initiative", which is still planned; prove it with task evidence or defer/reject it
   explicitly before closing the task`
2. `analysis: task "T" is traced to proven requirement "FR-3" but the trace carries no
   evidence; record the evidence with analysis_upsert before closing the task`

A third, from `analysis_upsert` itself:

3. `trace_task_removal ... the trace still links task(s) task-XXX; removing a task link
   from a ready record is refused`

## The fix: one upsert that sets the status AND the trace evidence

The patch's arrays are **replaced wholesale**, not merged. So a proven requirement needs
a matching trace row that names the task and carries evidence:

```json
{"requirements": [ ...ALL 17, with "status": "proven" on the ones you proved... ],
 "trace": [ ...ALL 17 rows, the proven ones with "status": "proven" and
             "tasks": [{"taskId": "...", "role": "BACKEND", "at": "ISO",
                        "evidence": ["command + the value it printed"]}] ... ]}
```

Rules learned the hard way:

- **Always send `requirements` and `trace` together.** Sending `requirements` alone makes
  `analysis_check` report `proven without task evidence`; sending `trace` alone drops the
  task links you omitted and gets refusal (3).
- **Resend every row.** If a delegation linked a task you did not include, the write is
  refused by name — add that task to its row and resend, do not "repair" the status.
- **`expectedRev` is the revision you last read.** A semantic edit reopens the record as
  `draft`; set `status:"ready"` in a second upsert (or in the same patch) before the next
  `delegate_task`.
- **A requirement with another outstanding task is not "last outstanding".** A milestone
  task can close while a sibling still traces the same requirement; that is what lets you
  close M0 while M2 is still running.
- **Evidence strings are read by a human later.** Put the command and the observed value
  (`two renders sha256:3ec7cf04…, 3329 B`), not "done".

## Token economics: prove per milestone

Each such upsert resends the whole requirement+trace arrays — for a 17-requirement
initiative that is roughly 7k tokens per proof round. Proving once at the end tempts you
into one giant patch and blocks every close in between. Prove per milestone, right after
that milestone's evidence lands, and close immediately.

## Ordering against child sessions

One role reuses ONE child session. `task_close` interrupts every linked child, so:

1. close the finished task while its child is idle (the child settled), **then**
2. `delegate_task` the next task for that same role.

Closing a task after the next delegation has started kills the child now serving the next
task. If two tasks share a role and both must stay open, park the finished one in `review`
with a `task_note` saying why, and close both when the session is idle.

## Quick checklist

- [ ] `analysis_check` shows the requirement still `planned`?
- [ ] Build ONE patch with `requirements` + `trace` (all rows), evidence on the task.
- [ ] `status:"ready"` + `resolveImpacts:"all"` if the record reopened.
- [ ] Close the task; if refused, read the named requirement/task and repeat once.
- [ ] Only then delegate the next task to the same role.
