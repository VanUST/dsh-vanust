---
id: TASK-186
kind: task
title: "Fix DOCS_OWNER guard: docs-writable set from the one registry, not a hardcoded list"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:04:04.552Z
updatedAt: 2026-12-14T12:11:53.609Z
acceptance:
  - text: "the docs-writable set is derived from the document registry (docs/INDEX.md): every registered document is writable by the docs preset and by nobody else, so PRESET-PROMPTS.md is no longer refused for the docs role and stays refused for other preset roles"
    done: false
  - text: "the rule lives in ONE place — no second hardcoded list of document paths beside the registry; a registered document added to the registry is writable without a code edit, and an unregistered path is refused"
    done: false
  - text: "the guard tests pass and the touched suites pass; quote commands with exit codes"
    done: false
  - text: "after the change the docs role can edit PRESET-PROMPTS.md:154; report so the DOCS edit can follow"
    done: false
boardId: task-mxn85axv-em4ijg
nonScope: ["no document content edit — the docs role does that after the guard is fixed", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-HOST]
role: BACKEND
scope: [plugins/orchestrator/lib/, plugins/host-kit/, plugins/orchestrator/orchestrator.mjs]
---

Fix the DOCS_OWNER guard's owner of the rule: it refuses `PRESET-PROMPTS.md` for the docs preset itself (earlier: 'outside that set') and for every other role ('only the docs preset writes registered documents'), because it keeps its own hardcoded path list beside the document registry. Make the docs-writable set come from one owner — the registry `docs/INDEX.md` (a registered document is writable by the docs preset and by nobody else; an unregistered path stays refused for every agent) — so `PRESET-PROMPTS.md` can be corrected by the docs role without a code edit. Find the guard by grepping for `DOCS_OWNER` under plugins/, change it at its owner, run its tests and quote exit codes. Short report.
