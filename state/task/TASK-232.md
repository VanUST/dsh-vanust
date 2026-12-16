---
id: TASK-232
kind: task
title: "Block 2 seat B: parser carries architecture and batches (2.3, 2.4)"
status: cancelled
revision: 5
createdAt: 2026-12-14T14:12:40.859Z
updatedAt: 2026-12-14T14:30:51.052Z
acceptance:
  - text: "2.3: `scripts/parse-plan.mjs` (through its lib module) fills `architecture`, `data`, `contracts` and `invariants` from the plan text; a new `scripts/plan-parse-proof.mjs` proves it against `tests/fixtures/plan-autolabel.md` and `tests/fixtures/plan-kit.md`, exits 0 and is quoted"
    done: false
  - text: "2.4: each parsed item carries its declared verification, completion condition, block triggers (when to stop and ask the architect, when to ask the owner) and batch id when the plan text states them; absent fields stay empty and are named, never invented"
    done: false
  - text: "`node scripts/parse-plan.mjs PLAN.md` output is valid JSON, `node scripts/plan-parse-proof.mjs` exits 0, plan-parse tests pass, check-file-size exits 0 (new proof script ≤500 lines, existing files not past their frozen baseline); quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxncqfj1-phi6mz
nonScope: ["no plugin code, no profile, no analysis record edit", "no other script", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3a51fb5f-42d5-47b1-9ba8-8e393a865a3b
preset: backend
reqIds: [R-PLAN]
role: BACKEND
scope: [scripts/parse-plan.mjs, scripts/lib/plan/, scripts/plan-parse-proof.mjs, tests/fixtures/plan-autolabel.md, tests/fixtures/plan-kit.md]
sessions:
  - sessionId: 3a51fb5f-42d5-47b1-9ba8-8e393a865a3b
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T14:12:21.869Z
---

Block 2 seat B — 2.3 M3 the SPEC carries the architecture and 2.4 batches and procedures in the plan: extend the plan parser (`scripts/parse-plan.mjs` through its `scripts/lib/plan/parse.mjs` module) to fill `architecture`, `data`, `contracts` and `invariants` from the plan text, and to carry per item its verification, completion condition, block triggers (when to stop and ask the architect, when to ask the owner) and batch id when the text states them (absent = empty, never invented). Write `scripts/plan-parse-proof.mjs` against `tests/fixtures/plan-autolabel.md` and `tests/fixtures/plan-kit.md`. Run the parser on PLAN.md, the new proof, plan tests and check-file-size; quote outputs. Short report.
