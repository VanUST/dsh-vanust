---
id: TASK-272
kind: task
title: "R-INTAKE: document intake — parse, preview added/changed/removed, commit idempotent, service op for the panel"
status: cancelled
revision: 5
createdAt: 2026-12-15T09:51:48.062Z
updatedAt: 2026-12-15T11:02:40.711Z
acceptance:
  - text: "a pasted plan-format document (markdown; PLAN.md-style tables and item blocks per tests/fixtures/plan-kit.md Appendix A and scripts/lib/plan/parse.mjs) is parsed into items, requirements, cases and decisions with stable identity: explicit `id:` else a stable slug of the entity's own folded title; each entity carries its own raw text; no persisted entity carries a path, hash or span of the uploaded document"
    done: false
  - text: "preview returns added / changed / removed grouped by kind plus unrecognized regions with heading and reason, matched against the current analysis record and the case library by entity id; an entity absent from the document is reported, never deleted; commit writes only what the preview showed as added/changed (requirements into the analysis record through the service — a requirement without capability and acceptance is refused/reported, not stored; cases into the case library) and is idempotent:"
    done: false
  - text: "the op is served on the analysis service: `op: \"document-intake\"`, body `{ action: \"preview\" | \"commit\", text }` (the panel calls it), and covered by tests with a wrong-product red then green (a red showing the feature absent/different on the previous tree is acceptable where the code is new); `check-file-size` exit 0, `check-portability` exit 0 after repacking changed plugins; affected suites green; quote commands and exit codes; report SHORT: ≤20 lines naming the contract fields the panel rend"
    done: false
boardId: task-mxoiv3e6-rmlei5
nonScope: ["no panel edits (UX/UI slot owns plugins/project-state-panel/)", "no plan-item ledger entity (CT-PLAN: no plan record kind) — plan items preview-only", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: ebebc1c6-3d5d-40b0-9b9e-bc6585d7026a
preset: backend
reqIds: [R-INTAKE]
role: BACKEND
scope: [scripts/lib/plan/, scripts/parse-plan.mjs, plugins/analysis/, plugins/test-cases/]
sessions:
  - sessionId: ebebc1c6-3d5d-40b0-9b9e-bc6585d7026a
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T16:22:02.031Z
---

Implement R-INTAKE document loading/parsing as a service op on the analysis service: given a pasted plan-format markdown document, parse it into plan items, requirements, cases and decisions with stable identity (explicit `id:` else stable slug of folded title; each entity carries its own raw text; never persist a path, hash or span of the uploaded document), return a preview of added / changed / removed entities and unrecognized regions with heading and reason, and commit idempotently (a second commit of the same document adds nothing; an entity absent from the document is reported, never deleted). Requirements commit into the analysis record with capability and acceptance validated (R-CHECK) as owner-origin writes; cases commit into the case library; plan items stay preview-only because the state journal has no plan record kind (CT-PLAN). Expose the op as `/analysis` `{op: "document-intake", action: "preview"|"commit", text}` for the panel (the UX/UI slot renders it). Add tests (preview adds/changes/removes, idempotent double commit, no document identity persisted, unparseable region reported), keep suites and gates green, repack changed plugins. Short report.
