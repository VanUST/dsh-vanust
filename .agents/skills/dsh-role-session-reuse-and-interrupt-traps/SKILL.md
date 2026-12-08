---
name: "dsh-role-session-reuse-and-interrupt-traps"
description: "Before delegating or closing tasks in a DSH workspace: one role reuses ONE live child session, so a second brief lands in the first task's running child and closing a task kills the child now serving another task."
metadata:
  evolvedFrom: "agent-session"
  evolvedAt: "2026-11-12T14:36:50.219Z"
---

# DSH orchestration: role sessions are reused, and close interrupts

Two failures, one cause: `delegate_task` keeps **one live child session per role**, and every task
lifecycle call that interrupts (`task_close`, `task_cancel`, `task_pause`) interrupts **every child
linked to that task**. When two tasks share a session, each of those behaviours hits the other task.

## The tells

1. `delegate_task` returns `"reused": true` with a `childId` you did not expect - usually the child
   id of a task that is still running. The new brief is queued into a **busy** child: the two briefs
   cross and neither deliverable can be trusted.
2. `task_close` returns `"interrupted": ["<sessionId>"]`, and a moment later a *different* task flips
   to `blocked` with reason `child <sessionId> ended with aborted`, plus the runtime notice
   "Background subagent ... was stopped before it finished. It left no closing message."

## The rules

1. **One live task per role at a time.** If a role's child is still running, `delegate_task` for that
   role reuses it.
2. **Close before you delegate, never after.** Finish and close the settled task *first*, then start
   the role's next task. Reversing the order kills the new work.
3. **Check `reused` in every delegation response.** If it is `true` and that session was busy with
   another task, stop the child (`task_stop` with the `sessionId`), then re-delegate *both* tasks.
4. **A stopped child leaves partial edits.** Its `stopReason` is `aborted`; the working tree may carry
   half a change. The next brief must open with: read the current state of your files, decide keep /
   finish / revert deliberately, and do not assume the edit is right because it exists.
5. **Recovery of a task stuck at `blocked` with "ended with aborted":** `task_update` with
   `status: "active"` and the revision you just read (blocked -> active is accepted), then
   `delegate_task` with `taskId`. Do not `task_cancel` a task you intend to finish.
6. **Tool argument names matter.** `task_close` wants `resultSummary` + `resultEvidence`; passing
   `evidence` returns `{"code":"needs_evidence"}` and the close is refused even though the evidence
   was in the call.
7. **Another chat's tasks are read-only.** `task_note` / `task_update` on a task created in a different
   chat fail with `{"ok":false,"code":"other_chat"}`. You can list workspace tasks, but you cannot add
   a directive to a running child from a different chat - put the directive where it will bind: the
   goal, and the next task you create in this chat.

## Why this is not cosmetic

A crossed brief produces a plausible report about the wrong work, and an interrupted child silently
converts a task into `blocked`, which then looks like a blocker from the project rather than an
orchestration slip. Both cost a full restart of the work and both are invisible in the task text.

## Evidence

2026-11-12, autolabel workspace: a second brief (error ledger) returned `reused:true` with the
mask-band task's live child `30349075`; stopping it put both tasks at `blocked ... aborted`. Minutes
later `task_close` on the schema-gate task returned `interrupted: 56e7e560`, which was at that moment
serving the frame-deletion task - that task flipped to `blocked` at 14:36:18, 26 s in.
