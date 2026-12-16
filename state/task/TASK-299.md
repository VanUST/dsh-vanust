---
id: TASK-299
kind: task
title: "R-PLAN part 2: plan item execution fields + completion fingerprint"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:15:38.252Z
updatedAt: 2026-12-15T13:03:32.382Z
acceptance:
  - text: "the plan-item entity carries the execution fields: title, body, order, status proposed|approved|rejected, verification proof|case|independent (a confirmed level is never lowered), completionCondition, stopReasons[], optional batchId, links [{kind: req|test|task, id, hash}]; revision, dates and hashes are maintained by the core; an older item without the new fields still reads (old format reads unchanged)"
    done: false
  - text: "write rules: the architect role proposes, the owner confirms and edits fields and links with one revision compare-and-set; a substituted role or a stale revision writes nothing (named refusal); journal replay reproduces fields and links; a link that does not resolve keeps the item unapproved (as the design says)"
    done: false
  - text: "the completion context (`plugins/project-state/lib/completion-context.mjs`) includes the approved plan items (fingerprint), so editing an approved item makes an old completion verdict inapplicable — probe it"
    done: false
  - text: "probes/tests: plan-entity.test.mjs extended (fields, role, stale revision, replay, no lowering, completion fingerprint changes on edit); project-state suite passes; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` exit 0 after repacking project-state; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxoo01z2-e6e5bm
nonScope: ["no edits in plugins/analysis/ or scripts/lib/plan/ (next task) or plugins/project-state-panel/ (UX slot)", "no removal of analysis spec here", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PLAN]
role: BACKEND
scope: [plugins/project-state/lib/, plugins/project-state/test/plan-entity.test.mjs, plugins/project-state/test/completion-context.test.mjs]
---

Extend the plan-item entity with its execution fields (R-PLAN, ARCH-PLAN-2 design from TASK-298): title, body, order, status, verification, completionCondition, stopReasons, optional batchId, links; write rules (architect proposes, owner confirms/edits fields and links by revision; foreign role or stale revision refused); old items read; verification level never lowered; and include approved plan items in the completion-context fingerprint so editing an approved item invalidates an old completion verdict. Add probes, keep the ceiling, repack project-state, quote commands and exit codes. Short report.
