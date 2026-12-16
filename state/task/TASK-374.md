---
id: TASK-374
kind: task
title: "P5a (R-ANSWER): owner/doc requirement lands confirmed; full architect-answer fixture parses"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:44:17.829Z
updatedAt: 2026-12-16T08:49:31.461Z
acceptance:
  - text: "the owner/document intake path lands a requirement from an owner or a document as confirmed at intake with `draft: false` and `source.by: 'owner'` (the owner's commit is the confirmation; the record stays ready) — inspect plugins/analysis/lib/analysis-document-intake.mjs and scripts/lib/plan/intake.mjs for the current behaviour and fix the smallest gap; do not weaken CT-AUTHORITY checks (real owner basis is still minted only by a human-origin panel submission; this is the owner's commit path thr"
    done: false
  - text: "a fixture test under tests/ (or the parser's existing test location) runs the full architect-answer format (Requirement|Case|Decision|Item|Plan item blocks with fields, grammar owner scripts/lib/plan/intake.mjs) and parses with zero unrecognized entries; quote the test command, count and exit 0; keep the parser the one grammar owner"
    done: false
  - text: "tests: `node --test plugins/analysis/test/*.test.mjs` pass (count), fixture test passes; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` quote; `node scripts/pack-plugin.mjs --dir plugins/analysis` exit 0 if analysis source changed (new version quoted, else say unchanged); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤20 lines"
    done: false
boardId: task-mxpvw23e-wymx93
nonScope: ["no docs/GUIDE.md edits (separate DOCS task)", "no edits in tests/cases/plan-item-crud.test.mjs or docs/cases/ (sibling TESTER task)", "no edits in plugins/project-state*, plugins/orchestrator/, plugins/taskboard/, scripts/check-*; no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-ANSWER]
role: BACKEND
scope: ["owner/doc requirement intake confirmation (draft false, source owner) and full architect-answer fixture"]
---

Implement PLAN.md P5a (R-ANSWER, plan-execution intake): the owner/document intake path lands a requirement confirmed at intake (draft false, source.by owner, record stays ready), and a fixture test proves the full architect-answer format (Requirement|Case|Decision|Item|Plan item blocks) parses with zero unrecognized entries. Read the existing intake code first; smallest change. Tests, file-size, portability, pack if analysis changed. Short report.
