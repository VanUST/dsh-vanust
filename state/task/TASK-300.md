---
id: TASK-300
kind: task
title: "ARCHITECT study (astra 6.3): cost of removing the user-vs-internal concept dichotomy"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:19:54.215Z
updatedAt: 2026-12-15T13:52:36.303Z
acceptance:
  - text: "the dichotomy is stated in concrete terms: which user concepts (document, plan item, requirement, case, task) vs which internal concepts (analysis record and its id, requirements[] with source/draft/capability/acceptance, decisions[] owner-only, spec/specProposal, trace with evidence, verdicts, completion gate, evidence debt) — where they overlap and where they diverge today, with file:line"
    done: false
  - text: "2-3 options priced on real ground: (a) keep the two layers and make the mapping strict (one user vocabulary; the panel writes the record on the owner's behalf; the owner never types internal fields — owner-only fields become panel-generated facts like the basis quote hash), (b) rename/reshape the internal concepts to the user words across code and storage, (c) collapse the layer (plan items, requirements, cases own their data; the record container disappears) — for each: what changes (owner modu"
    done: false
  - text: "a recommendation with the smallest first step that removes the most visible dichotomy; name what the owner should NOT be asked to fill by hand; read-only for code; report SHORT: ≤30 lines"
    done: false
boardId: task-mxoo5ji1-zioy91
chore: true
choreReason: "Owner asks for an analysis of what it costs to remove the split between the owner's model and the internal concepts; read-only design study, no code change."
nonScope: ["no code edits, no schema change, no migration", "no edits in plugins/project-state-panel/ (UX slot active) or plugins/project-state/ (TASK-299 active)", "no restart, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["design study: cost of removing the user-vs-internal dichotomy (read-only)"]
---

Analyse the cost of eliminating the dichotomy between the owner's model (document → plan items, requirements, cases, tasks) and the system's internal concepts (analysis record, requirements[] fields, decisions[] owner-only, spec, trace/verdicts, completion gate, evidence debt). State where they overlap and diverge today; price 2-3 options (strict mapping with one user vocabulary; renaming/reshaping internals to user words; collapsing the layer) by changed owners/modules/contracts/storage, migration of existing data, risk to the safety rules (owner basis, independent evidence, verdict authority, completion gate, debt) and rollback; recommend one and the smallest first step. Read-only report, ≤30 lines.
