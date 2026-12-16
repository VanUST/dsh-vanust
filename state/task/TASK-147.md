---
id: TASK-147
kind: task
title: "State contract for extraction: what an extracted owner receives (row A blocker)"
status: done
revision: 6
createdAt: 2026-12-14T10:09:02.582Z
updatedAt: 2026-12-14T15:30:21.126Z
acceptance:
  - text: "the contract (or composition rule) that every extracted owner receives is named field by field, with the invariant each field carries"
    done: false
  - text: "for each of the four files: what CAN move mechanically and what cannot, and why, with file:line"
    done: false
  - text: "the decision between an explicit state contract, mechanical-only extraction with named exceptions, and the factory-per-unit composition is stated with its cost"
    done: false
  - text: "the resulting rule is directly usable by an implementer: one paragraph they can follow without asking again"
    done: false
boardId: task-mxn41gie-6bcaza
nonScope: ["no edits, no code", "no re-planning of the rows (that is W-3's order)"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-SPLIT]
role: ARCHITECT
scope: ["the state contract for extracted owners: read-only decision"]
---

Resolve the blocker that stopped extraction row A, architecturally rather than by pressing for a local patch. The seams in ADDITION 9 cut INSIDE closures: `createService` (2 229 lines, taskboard.mjs:1942-4170) holds config, logger, hooks, pathFor, the board lock, childLinks and caches; `apply` (1 093 lines, :4188-5280) holds tool registration and the command; `project-state/lib/core.mjs` has one 685-line `const service = {…}` at :785-1469. A mechanical move would either produce a forwarding module (forbidden by the plan's own rule) or change the write order and the lock (forbidden by the extraction acceptance). Decide the shape: (a) an explicit state contract every extracted factory receives, (b) mechanical-only extraction with named, reviewer-approved exceptions, (c) a factory per unit composed at the entry point — or another shape you judge better. Name the contract field by field with the invariant each field carries, say per file what can move mechanically and what cannot, and give the implementer one paragraph they can follow without asking again.
