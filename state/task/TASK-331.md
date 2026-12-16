---
id: TASK-331
kind: task
title: "ARCHITECT (astra 6.3): plan view design — chronology, multi-plan links, windows/scaling, TODO.md analysis"
status: cancelled
revision: 11
createdAt: 2026-12-15T14:30:55.835Z
updatedAt: 2026-12-15T15:06:12.890Z
acceptance:
  - text: "reads notes/TODO.md fully and covers every item relevant to workflow/UI/architecture (especially 4a–г, 5, 6, 7, 8, 9, 11, 13, 14, 17, 18, 19) — each with a concrete proposal or a plain rejection with why"
    done: false
  - text: "answers the owner's questions with a design: how the plan timeline/chronology is built (what orders items, what dates/sequence the model needs), how links requirement/case/task form when there are several plan items and a chronology, how planned items and their links are shown across the whole plan, how the panel adapts to changes in tests/requirements and to adding a new plan, and how it scales to long sessions with a visual strategy (what is shown in a window, what collapses, level of detail,"
    done: false
  - text: "the design is decision-ready: the model changes (plan item fields, hierarchy of plans, group/blocks, many-to-many links), the projection/API changes, the screen states with numbers (how many nodes per view, render/scroll budget, update without relayout), what files change in project-state and project-state-panel, the checks proving each part, the rejected alternatives and the rollback; also the exact decision text for ARCH-PLANVIEW-1 naming R-PLANVIEW (the owner will confirm it)"
    done: false
  - text: "read-only: no code edits, no restart of :3080/:3081/:3082, no commit; put the full design in the task note and keep the report structured ≤60 lines"
    done: false
boardId: task-mxosszrq-fjattx
nonScope: ["no code edits", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-PLANVIEW]
role: ARCHITECT
scope: ["design study: plan view chronology, multi-plan links, adaptation and scaling (read-only); covers notes/TODO.md; writes PLAN.md"]
---

ARCHITECT design (gpt-6.3-astra, owner asked): read notes/TODO.md and the owner's questions about the plan view, analyse the current plan graph (0.1.142) and model, and propose a design: timeline/chronology of plan items, links between requirements/cases/tasks across several plan items and a chronology, planned items and their links over the whole plan, adapting to changed tests/requirements and a new plan, scaling to long sessions with a windowed visual strategy; also solutions to the owner's TODO items. Read-only; decision-ready with model, projection/API, screen states with numbers, files, checks, alternatives, rollback and the ARCH-PLANVIEW-1 decision text. Full design in the task note, report ≤60 lines.
