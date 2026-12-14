---
id: TASK-127
kind: task
title: "Design decisions: B-7 tool budget and the critic-verdict close gate"
status: done
revision: 9
createdAt: 2026-12-14T08:59:02.335Z
updatedAt: 2026-12-14T09:17:04.006Z
acceptance:
  - text: "B-7 decided: for the orchestrator's 55 tools against `tools: 51 / recommended: 42`, and for `diagram` unregistered for the root, one recommendation with its cost and the cheaper alternative rejected"
    done: false
  - text: "R-CLOSE AC-1 designed: what counts as a critic verdict, which component reads it at close, where it is stored, what it costs, and the invariant that stays true"
    done: false
  - text: "R-CLOSE AC-2 designed: plan completion refused while a registered document is stale — which gate, which check, what the owner sees"
    done: false
  - text: "each claim cites file:line; what the repository cannot tell you is named as a missing fact, not guessed"
    done: false
boardId: task-mxn1jg7j-tfgnpj
nonScope: ["no edits and no code", "do not open the design map or read the whole repository — read the named components only", "no decision about M1-M4: the owner has confirmed them"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-CLOSE]
role: ARCHITECT
scope: ["the tool budget and the critic-verdict gate: read-only decision report"]
---

Give two design decisions the programme is blocked on, from the current tree. (A) B-7: `context-budget` is red for the orchestrator (55 tools against declared `tools: 51`, recommended 42) and for the architect (schemaBytes 33411 against 20000), and `diagram` is registered globally but no allow list names it for the root (the tool-surface proof says it is not registered for the orchestrator). Decide: register `diagram`, remove it, or raise the budget with a reason — one recommendation, its cost, the alternative rejected. (B) R-CLOSE AC-1 and AC-2 have no product gate: no check reads a critic verdict, and plan completion is not refused while a registered document is stale. Decide the smallest mechanism that makes the requirement true without adding a second acceptance seat (the critic is the tester seat, R-SEAT): what a critic verdict is, who reads it at close, where it lives, and whether it is a new field on the case run, a task result, or a named task row. Name what would break.
