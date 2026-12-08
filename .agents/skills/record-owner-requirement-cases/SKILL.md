---
name: "record-owner-requirement-cases"
description: "Record a requirement the owner stated in chat as a case in docs/cases/: short slug-safe title (the id is truncated at 64 chars and a long title is rejected), source:human, unverified, linked to the task that implements it."
whenToUse: "When the human states a requirement, acceptance expectation or bug/feature intent that should be tracked as a target test case rather than remembered only in the conversation."
metadata:
  evolvedFrom: "Session 2026-11-11 (autolabel_pipeline redesign): two case_record calls rejected with INVALID_CASE_ID because the auto-slug of a long title ended in '-'; retried with shorter titles and 10 owner-requirement cases were recorded and linked to the design tasks."
  evolvedAt: "2026-11-11T13:19:18.111Z"
---

# Recording a requirement the owner stated, as a case

Use this when the human states a requirement in chat that should outlive the session — the
case library (`docs/cases/`, `case_record` / `case_get` / `case_list` / `case_drift`) is the
only place a target requirement survives a restart. Do this before implementation, not after.

## Procedure

1. **Make the title short enough to slug.** The case id is the title slugged and truncated to
   64 characters. A title whose slug is longer than that truncates mid-word and leaves a
   trailing `-`, and the validator rejects it:

   ```
   INVALID_CASE_ID: "seek-after-the-initial-clip-load-is-instant-and-never-shows-"
     is not a case id; expected ^[a-z0-9]+(-[a-z0-9]+)*$
   ```

   Keep the title under ~60 characters, or pick a short outcome-focused phrasing. Retrying
   with a shorter title works; the failed call created nothing, so there is no duplicate.

2. **Set `source: "human"`.** The case is then recorded as `unverified` and no verification is
   claimed. Never mark it `verified` — you did not run it.

3. **`automated: false` plus a named `reason`.** A requirement has no surface to run yet. State
   the concrete missing surface, e.g. "приёмочный сценарий для плеера v3; поверхность появится
   вместе с новым лейблером". Also supply `steps` and `expected`: `expected` is the observable
   outcome, `steps` is how a person or a later harness reproduces it.

4. **Link the implementing task** with `linkedTaskId`. Link the design or implementation task
   that owns the requirement — not the program umbrella, when a specific task exists.

5. **Tag consistently.** Use `owner-requirement` plus a domain tag (`labeler`, `assist`, `data`,
   `orchestrator`). Domain tags are what later filtering relies on.

6. **Do not duplicate.** Before recording a batch, run `case_list` and read the existing titles.
   A batch of 10-12 requirements is normal for one message; two of them, not twenty, when the
   message only implies the rest.

7. **Point the children at them, do not re-derive them.** In a UX/test brief, list the recorded
   titles and tell the child to link to those cases instead of restating them as new ones.

## Why this matters here

The owner's rule for this workspace: the case library holds every target case, and it is
replenished from his requirements, from obvious/core features, and from what agents flag as
important. The library is the acceptance substrate the new UI will be judged by; a requirement
that only exists in a chat message is lost at the next restart.
