---
id: TASK-298
kind: task
title: "ARCHITECT design (astra 6.3): move execution attributes to the plan item, drop analysis `spec`, intake commits plan items"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:12:51.720Z
updatedAt: 2026-12-15T13:03:33.905Z
acceptance:
  - text: "a single model written plainly: document (markdown, pasted by the owner in the panel or proposed by the architect) is parsed into plan items, requirements and cases; a plan item carries its execution attributes (how it is checked — verification level; done when — completion condition; stop if — stop reasons; batch) plus links to requirements, cases and tasks; the analysis record holds requirements and decisions only and no longer carries a `spec`/`specProposal` object; the record id (formerly 'i"
    done: false
  - text: "exact plan-item shape (fields, identity, states proposed/approved, who writes which field, revision compare-and-set), the fate of the just-added analysis spec modules/command/schema fields (`analysis-spec*.mjs`, `spec`, `specProposal`, `spec.confirm`) — removal is acceptable since nothing depends on it yet, and the document-intake change: commit now writes plan items through the plan owner (idempotent, absent never deletes) in addition to requirements and cases"
    done: false
  - text: "each part carries a check (probe/test command) and the landing files; the architecture document sentences to replace (CT-PLAN and any SPEC contract, §7 if needed) and the rollback; note that record decisions are owner-only so write the decision text as the owner would record it (id ARCH-PLAN-2, requirementIds [R-PLAN]) in the report; read-only for code; report SHORT: ≤25 lines"
    done: false
boardId: task-mxonwh41-dsl9y5
nonScope: ["no code edits (design decision only)", "no edits in plugins/project-state-panel/ (UX slot active)", "no restart, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-PLAN]
role: ARCHITECT
scope: ["design decision: plan item owns execution attributes; analysis spec removed; intake commits plan items"]
---

ARCHITECT design decision after the owner approved the model: one markdown document (pasted or proposed by the architect) is parsed into plan items, requirements and cases; a plan item owns its execution attributes (verification level, completion condition, stop reasons, batch) and its links; the analysis record keeps requirements/decisions only and the just-added `spec`/`specProposal` object and `spec.confirm` command are removed; document-intake commit writes plan items through the plan owner; the record id ('initiative') stays invisible. State the plan-item shape and write rules, the fate of the analysis spec modules and their tests, the document-intake changes, the checks per part, the documentation sentences to replace, the rollback, and the owner-facing decision text ARCH-PLAN-2 for the analysis record. Read-only. Short report.
