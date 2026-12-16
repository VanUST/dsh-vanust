---
id: TASK-301
kind: task
title: "R-INTAKE part 2: document intake commits plan items through the state core"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:20:28.851Z
updatedAt: 2026-12-15T13:03:32.547Z
acceptance:
  - text: "the document-intake commit writes plan items through the plan owner (state core) in addition to requirements and cases: order requirements/cases through their services first, then the plan item with links; tasks are never created; a partial failure is visible in the response (which part failed) and a plan item with an unresolved link is not approved"
    done: false
  - text: "parser (scripts/lib/plan/intake.mjs) reads the plan-item execution fields (verification, completionCondition, stopReasons, batchId) and explicit item ids; the preview shows the item with those fields added/changed; commit confirms the shown changes and revisions; one input creates the three kinds (requirement, case, plan item)"
    done: false
  - text: "idempotence: committing the same document twice changes no revision and appends nothing to the journal; an entity absent from the document is reported in `removed`, never deleted; identity stable per item (recordId + explicit id or folded-title slug)"
    done: false
  - text: "probes/tests: document-intake.test.mjs extended — one input creates three kinds; repeat changes nothing; absence deletes nothing; unresolved link keeps item unapproved; requirements without capability/acceptance still refused; `node --test plugins/analysis/test/document-intake.test.mjs` and `node --test plugins/analysis/test/*.test.mjs`, `plugins/test-cases/test/*` pass; repack changed plugins (analysis, test-cases; also repack proof-guard if its tarball is stale) so `node scripts/check-portabil"
    done: false
boardId: task-mxoo69y4-530l0w
nonScope: ["no analysis spec removal in this task", "no panel edits (UX slot active)", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-INTAKE]
role: BACKEND
scope: [scripts/lib/plan/, plugins/analysis/lib/analysis-document-intake.mjs, plugins/analysis/lib/analysis-apply-command.mjs, plugins/analysis/test/document-intake.test.mjs, plugins/test-cases/lib/document-case.mjs]
---

Extend document intake so commit writes plan items through the plan owner (state core): requirements and cases first through their services, then the plan item with links; parser reads execution fields (verification, completionCondition, stopReasons, batchId) and explicit ids; preview and commit show shown changes and revisions; no tasks created; partial failure visible; unresolved link leaves the item unapproved; idempotent repeat; absence reported not deleted. Extend probes/tests, repack changed plugins (and proof-guard/test-cases if stale), quote commands and exit codes. Short report.
