---
name: "shared-deliverable-append-not-overwrite"
description: "When your brief names a report file another child may already have written, treat the write tool's \"file has not been read\" refusal as the tell and append an addendum instead of overwriting a sibling's deliverable."
whenToUse: "You are a delegated child (AUDIT/RESEARCH/BACKEND) told to produce reports/...md or docs/...md in a workspace where the taskboard shows sibling children on neighbouring tasks, and a `write` to that exact path is refused."
metadata:
  evolvedFrom: "task-mwaoqth1-ti9i82 (RESEARCH, pipeline/assist/debug-ui impact): wrote reports/db-ui-dataflow/PIPELINE_IMPACT.md, refused because the AUDIT child task-mwang7xo-vs97a7 had already written it; appended §9 with registration/frame-space/bridge impacts and extended the risk table 7-11 instead of overwriting."
  evolvedAt: "2026-11-10T12:57:02.244Z"
---

# Append to a shared deliverable, do not overwrite a sibling's work

## Symptom

Your task brief says "produce `reports/<x>/Y.md`". You `write` that path and get:

```
Error: cannot modify ".../Y.md": file has not been read — read the file, then retry
```

The file is not yours and not empty. A sibling child (the taskboard lists it — check `task_list`
scope `workspace` and the parent task's `children`) already wrote the same deliverable, often from
a neighbouring brief: AUDIT owns "inventory/impact", RESEARCH owns "impact analysis", and both can
name one filename.

## Procedure

1. `read` the path (full file, in ranges). Do not `write` yet.
2. Diff the sibling's file against **your** acceptance list, line by line, not by topic. Their
   sections will overlap yours by title and still miss your required items (in one real case: a
   "pipeline impact" report had orchestrator+producers+debug-ui but no section on registration
   metadata identity, frame space/map, or the `dataset_export` bridge).
3. Verify two or three of the sibling's factual claims against the source yourself. If one is
   incomplete, do not rewrite their row — add a precise amendment ("§0/§4 amended: …") with the
   `file:line` that shows the gap. A claim that contradicts theirs and cannot be proven from the
   file must be dropped, not softened.
4. Write the file back as **their text verbatim + your addendum** under a `---` rule:
   ```markdown
   ---

   # N. Addendum — <your three missing items>

   Added <date> by the <ROLE> task `<task-id>` on top of §0–§(N-1) (owned by the audit task).
   It supplies what that part names but does not prove line by line: … It does not restate the
   route inventory.
   ```
   Keep every original line: the orchestrator accepts the file as one deliverable and cannot see
   that two agents wrote it.
5. Add your risks as **new numbered rows** in the existing risk table (7, 8, 9…) and a single
   phase-mapping table; never renumber theirs.
6. In your final report to the orchestrator, lead with the collision: "the file already existed from
   the AUDIT child; I appended §N rather than replacing it — decide which child owns the path." The
   orchestrator owns acceptance and may want one child to stop.

## Why not write your own file

A second filename (`Y_RESEARCH.md`) is invisible to a consumer that reads the brief's exact path,
and a full overwrite destroys a sibling's evidence you did not re-derive. Neither is acceptable
without the orchestrator's decision.

## Failure this prevents

The write refusal looks like a sandbox/permission quirk; retrying with a fresh path, or forcing a
replace, silently loses another agent's audit or leaves two contradicting deliverables under one
name. Reading first turns the refusal into the signal that the file is shared.
