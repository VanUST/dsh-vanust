---
id: TASK-348
kind: task
title: "Old leftover Z3 design: scope budget in delegation (ARCH-SCOPE-1 proposal)"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:24:53.739Z
updatedAt: 2026-12-15T15:33:42.769Z
acceptance:
  - text: "a written design proposal for the scope budget (Z3 leftover) covering: fields set before start (expectedFiles: path[], expectedNetLines or small range, optional — absent keeps current behaviour), how the brief renders the budget, how task_close measures actual net lines/files from the task's baseCommit to the working tree (git diff --numstat on scope paths, no new dependency), what happens on excess (not a hard block: routes the completed task to the economy review — delegate_review economy flag"
    done: false
  - text: "the record's requirement R-SCOPEBUDGET (rev 274) read first; docs/ARCHITECTURE.md and the orchestrator/taskboard seams read; no code edits; do not try to write decisions via analysis_upsert (owner-only; it will refuse)"
    done: false
  - text: "return the `ARCH-SCOPE-1` decision row text in the reply: decision (one sentence), rationale, at least one rejected alternative, requirementIds [R-SCOPEBUDGET], plus ordered implementation steps and task sizes; SHORT ≤30 lines"
    done: false
boardId: task-mxour5wd-18kxqp
chore: true
choreReason: "Owner priority: finish the previous plan's leftovers — Z3 (scope budget in the delegation brief) is the remaining design item; design must precede implementation and needs an architect decision."
nonScope: ["no code edits", "no decision write via analysis_upsert (owner-only; the orchestrator records it)", "no server restarts, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-SCOPEBUDGET]
role: ARCHITECT
scope: ["design: scope budget Z3 (read-only, no files)"]
---

Design the old programme's Z3 leftover — the scope budget in delegation: expectedFiles and expectedNetLines set by the architect before start, rendered in the brief, measured at task close against the base commit, and excess routed to the economy review without blocking the close; absent budget keeps current behaviour. Return the architecture design with files/functions, alternatives rejected, rollback, verification commands, and the `ARCH-SCOPE-1` decision row text (requirements R-SCOPEBUDGET) for the orchestrator to record. Read-only. Short report.
