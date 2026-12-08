---
name: "follow-up-brief-lifts-non-scope"
description: "When a follow-up brief must do what the previous brief forbade (build, deploy, delete): the task ROW is part of the brief, so give the action its own row, state the lift in words, and verify on disk — never read a brace-glob miss as evidence."
metadata:
  evolvedFrom: "autolabel_pipeline 2026-11-27, TASK-590/591: three deploy briefs attached to a read-only pre-flight row; the child obeyed the row's objective («Только разведка … ничего не менять») each time, deploy stamp stayed 20261127-165654; the deploy finally started on a dedicated row task-mwz9682z-yjeqae with role DEVOPS · выкатка db-ui (forceRole) and a brand-new session. Same session: brace-glob {a,b} returned \"No files found\" and was misread as \"14 paths deleted\"."
  evolvedAt: "2026-11-27T17:26:23.701Z"
---

# Follow-up brief that must lift an earlier prohibition

`delegate_task` with `taskId` reuses the role's session, and what the child reads is **the task row
plus the brief**: title, objective, acceptance and non-scope are rendered together. A row whose
objective says "read-only reconnaissance, change nothing" cannot serve a deploy, however emphatic the
brief is.

Observed 2026-11-27 (autolabel, TASK-590 / `task-mwz8r7td-24939z`): a pre-flight brief said
"make build / service-recreate / make mirror — запрещены". Three times a follow-up brief ordered the
deploy; three times the child re-ran the pre-flight, returned a complete six-point report and stated
it had built, mirrored and deleted **nothing** («non-scope брифа соблюдён»). Only the third report
made the cause visible: the ROW's objective still said «Только разведка … ничего не менять». The
deploy stamp never moved; three deploy cycles were lost, and every report looked like compliance.

## Procedure

1. **Give the action its own row.** A step that must change the world gets a task whose objective
   states the action and whose acceptance states its proof. Do not reuse the read-only row: update
   it or open a new one (`task_create`) with the deploy contract — commands named, proof named,
   non-scope carrying only what is still forbidden.
2. **Say the lift in the child's own vocabulary.** Open the objective with an explicit sentence:
   «запрет на сборку и зеркало из предыдущего брифа БОЛЬШЕ НЕ ДЕЙСТВУЕТ — в этой строке
   `make mirror`, `make build BUILD_SERVICES=<svc>` и `make service-recreate SERVICE=<svc>`
   РАЗРЕШЕНЫ и обязательны». Repeat the exact commands; never rely on "do the deploy".
3. **Replace the seat when it has refused twice.** A reused session carries its earlier reading of
   the task. Open the action on a distinct role label (e.g. `DEVOPS · выкатка db-ui`) with
   `forceRole: true` and the new `taskId`: a fresh session reads only the new row.
4. **Verify the effect on disk, not in the report.** For a deploy: the stand's own stamp —
   `deploy.json` / `deploy-head.json` (`git_sha`, `stamp`, `verified.differing`) — must change.
   For a deletion: `test -e` on the exact path. A child's "готово" is a claim; the stamp is evidence.
5. **Check `reused` in the delegate response.** If the child is still busy (`running: true`), the
   brief is queued into a working turn and the two cross — stop it (`task_stop` with `sessionId`)
   and re-delegate once it settles.

## The brace-glob false negative

`glob` with brace alternatives (`{a.js,b.js}`) can match nothing, and "No files found" then reads as
"the files are gone" — the opposite of the truth. Observed in the same task: the 14 stale paths were
still on the stand while the orchestrator had already concluded they were deleted.

- One path per call, or a plain `*` inside the directory, or `read` the single file you care about.
- When "nothing found" is the evidence for a state change, confirm it with a positive control: glob
  a sibling file you know exists in the same directory. If the control also returns nothing, the
  pattern is broken, not the workspace.

## Why it matters

A crossed or non-scoped brief produces a complete, plausible report about the wrong work; the board
then records a claim where a result should be, and the next step builds on nothing.
