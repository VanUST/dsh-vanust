---
id: TASK-310
kind: task
title: "Intake: explicit ARCH- decision ids from a document can be approved by the owner"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:09:13.306Z
updatedAt: 2026-12-15T13:52:00.798Z
acceptance:
  - text: "the plan parser accepts an explicit decision id of the form ARCH-<NAME> (and a plain D<n> as before) both in a pipe-table row and in an E-D block; `scripts/plan-parse-proof.mjs` and the intake tests stay green with a new probe that parses an ARCH- row"
    done: false
  - text: "document intake preview shows the decision (id, decision text, rationale if given) and commit writes it into the record's decisions[] with that exact id, human origin from the panel, and requirementIds resolved by the requirement ids named in the document when present; a repeated commit does not add it twice; an invalid id is refused/unrecognised with a reason"
    done: false
  - text: "the panel's existing decision preview/Approve path needs no new field for this (it already shows decisions and sends the preview revision); if it filters ids, name the exact line and fix it in the panel file only if no one else claims the panel (panel slot is idle now) — otherwise report the line"
    done: false
  - text: "tests: new probe in plugins/analysis/test/document-intake.test.mjs or a new test file; `node --test plugins/analysis/test/*.test.mjs` passes; `node scripts/plan-parse-proof.mjs` passes; `node scripts/check-file-size.mjs` and `node scripts/check-portability.mjs` exit 0 after repacking analysis; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxopwx3b-n338k5
nonScope: ["no record writes by an agent (the owner's Approve is the write path)", "no changes to requirement write rules or analysis mask", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-INTAKE]
role: BACKEND
scope: [scripts/lib/plan/parse.mjs, scripts/lib/plan/intake.mjs, scripts/lib/plan/intake-plan.mjs, plugins/analysis/lib/analysis-document-intake.mjs, plugins/analysis/test/]
---

Let a document-recorded decision carry an explicit ARCH- id so the owner's Approve in the panel can record the architect's decision: extend the plan parser to accept an explicit decision id of the form ARCH-<NAME> (table row and E-D block), carry id, decision text and rationale into the document-intake preview, and commit it into the record's decisions[] with that id, human origin and the requirement ids named in the document when they exist. Idempotent repeat; invalid id reported. Extend probes/tests, repack analysis, quote commands and exit codes. Short report.
