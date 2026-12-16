---
id: TASK-376
kind: task
title: "P5 acceptance case (R-ANSWER): document requirement confirmed at intake + full architect answer parse"
status: cancelled
revision: 7
createdAt: 2026-12-16T08:47:43.637Z
updatedAt: 2026-12-16T08:51:45.400Z
acceptance:
  - text: "independent acceptance case for R-ANSWER: a real test under tests/cases/ plus a docs/cases record naming requirement R-ANSWER and the criterion ids it covers (read the record's R-ANSWER acceptance: AC-1 document/owner requirement lands confirmed draft:false + source.by owner + record ready; AC-2 full architect-answer fixture parses with zero unrecognized), surface files and a measured run reference"
    done: false
  - text: "observed RED on a wrong product (disposable copy/clone without the confirmed-at-intake flag or with the parser missing block types — e.g. copy where draft is not set / unrecognized entry) then GREEN on the current tree: `node --test tests/cases/<name>.test.mjs` exit 0, quote test count and metrics"
    done: false
  - text: "scenarios: document intake commit of an owner/document requirement yields draft:false, source.by 'owner', record.status 'ready'; an agent-origin commit is still refused (CT-AUTHORITY intact); the full architect answer (Requirement/Case/Decision/Item/Plan item blocks with fields) parses with zero unrecognized entries via scripts/lib/plan/intake.mjs public function"
    done: false
  - text: "NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits (tests/cases + docs/cases only; report a real defect to BACKEND); quote commands, outputs, exit codes; SHORT report ≤25 lines with caseId, runId, covered criteria"
    done: false
boardId: task-mxpw0fe1-gghn4v
chore: true
choreReason: "Independent acceptance case for PLAN.md P5 (R-ANSWER): owner/document requirement confirmed at intake and full architect-answer format parsing; implementation landed (analysis 0.93) and needs its measured case."
nonScope: ["no product edits in plugins/ or scripts/", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-ANSWER]
role: TESTER
scope: [tests/cases/, docs/cases/]
---

Write and run the independent acceptance case for P5a (R-ANSWER): a document/owner requirement committed through the intake path lands confirmed (draft:false, source.by owner, record stays ready) while an agent-origin commit stays refused; the full architect answer (Requirement/Case/Decision/Item/Plan item blocks) parses with zero unrecognized entries. Observed red on a disposable wrong product then green on the current tree; record the case with criteria/surfaces/run. Tests/cases and docs/cases only. Short report.
