---
id: TASK-274
kind: task
title: "ARCHITECT decisions (astra 6.3): G1–G3 chain, brief excerpts, SPEC fields, scope budget, plan entity"
status: cancelled
revision: 6
createdAt: 2026-12-15T09:56:30.294Z
updatedAt: 2026-12-15T12:12:52.995Z
acceptance:
  - text: "decisions recorded in the analysis record (docs/analysis/harness-workflow.json via analysis_upsert) with ids ARCH-*, each naming a rejected alternative and why it lost, the components/invariants kept, the checks that prove it, the rollback, and the requirement ids it serves"
    done: false
  - text: "one decision per topic: (1) the G1–G3 chain — module headers ACCEPTS/PROOF, its writer (an append-only proof journal), conformanceFor, the write-time rule; (2) rule excerpts in the delegation brief (A5/A6/F6.3, scope-derived, byte-stable, dropped before the contract); (3) SPEC fields in the analysis record schema (P3.1: steps, verification, completion condition, block triggers, batch ids) and who may write them (owner vs architect vs agent mask); (4) scope budget fields in the brief (Z3: expecte"
    done: false
  - text: "for BUILD decisions also name the smallest implementation slice and its acceptance (a check command or a probe), and the architecture document sentence that must be amended (handed to DOCS); read-only for code; report SHORT: ≤30 lines"
    done: false
boardId: task-mxoj1546-c0mfr7
nonScope: ["no code edits during this decision pass (the decisions are the deliverable)", "no edits to plugins/project-state-panel/ or scripts/lib/plan or plugins/analysis (in-flight slots)", "no restart, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-PLAN]
role: ARCHITECT
scope: [docs/analysis/harness-workflow.json]
---

ARCHITECT decisions on the four architectural gaps the audit found — delegate each to a BUILD (smallest first slice with landing points and a check) or DROP (with the reason), and record the decisions in the analysis record: (a) G1–G3 chain: module headers ACCEPTS/PROOF, a proof journal, conformanceFor, the write-time rule; (b) rule excerpts in the delegation brief (scope-derived, byte-stable, dropped before the contract); (c) SPEC schema fields in the analysis record (steps, verification, completion condition, block triggers, batch ids; who may write them); (d) scope budget fields in the brief (Z3). Also confirm the plan-entity design (R-PLAN, owner approved building it): kind `plan` in the state journal — KINDS/DIRS/ID_PATTERN, state/plan/<ID>.md, identity, writer mask (owner confirms; architect drafts/proposes), projection join with requirements/cases/tasks, coexistence with the generated plan view, and the CT-PLAN sentence for DOCS. Report each decision's BUILD/DROP outcome and the smallest next step.
