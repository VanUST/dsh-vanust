---
id: TASK-302
kind: task
title: "R-INTAKE part 3: preview revision + human-origin check for owner-only writes"
status: cancelled
revision: 6
createdAt: 2026-12-15T12:45:39.252Z
updatedAt: 2026-12-15T13:03:33.627Z
acceptance:
  - text: "the document-intake preview response carries the record revision it was computed from; the commit/confirm carries that revision back to the service and a stale revision is refused (`revision_conflict` or the existing code) writing nothing — probe: preview at rev N, another write moves the record to N+1, commit with N → refused, record unchanged"
    done: false
  - text: "an owner-only write (decisions and other owner fields) through the panel path requires human origin: a call from an agent-origin path is refused with a named code (`human_origin_required` or the existing one) and writes nothing — probe: agent call does not reach rev+1; human-origin (panel) call succeeds at the same rev"
    done: false
  - text: "the panel's own request can carry the preview revision (the response shape documents the field the panel will send) and the existing tests stay green; probes written in plugins/analysis/test; `node --test plugins/analysis/test/*.test.mjs` passes (count), `node scripts/check-file-size.mjs` exit 0, repack analysis and `node scripts/check-portability.mjs` 25/25; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxop2ncv-7spnkc
nonScope: ["no edits in plugins/project-state-panel/ or plugins/project-state/", "no spec removal in this task", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-INTAKE]
role: BACKEND
scope: [plugins/analysis/lib/, plugins/analysis/test/]
---

Fix the analysis confirmation path (blocker from TASK-284 report): document-intake preview returns the record revision it was computed from; commit requires that revision and refuses a stale one without writing; an owner-only write (decisions and other owner fields) through the panel path requires human origin so an agent-origin call is refused; document the field the panel will send. Add probes, run the analysis suite and gates, repack analysis. Short report.
