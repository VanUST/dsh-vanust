---
id: TASK-285
kind: task
title: "P3.1 / ARCH-SPEC-1: SPEC schema fields in the analysis record"
status: cancelled
revision: 5
createdAt: 2026-12-15T11:57:16.361Z
updatedAt: 2026-12-15T12:19:33.790Z
acceptance:
  - text: "the analysis record schema carries the SPEC of one package and one step: stable ids, verification level, completion condition, stop reasons, batch ids — a requirement or plan record can state them; an old-format record still reads unchanged"
    done: false
  - text: "authorship: the architect role proposes SPEC fields to a revision, the owner confirms the exact text; a direct agent write to these fields is refused (owner_only_field) and a stale confirmation (revision moved) is refused; the other agents' mask is unchanged"
    done: false
  - text: "tests: probe for old format read, direct agent write refused, stale confirmation refused, owner write accepted; analysis test suite passes; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` exit 0 after repack; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxonbn7q-yontnb
nonScope: ["no edits outside plugins/analysis/", "no change to existing requirement write rules", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 4e72dd30-877c-4d16-96f5-1cfcdc80da72
preset: backend
reqIds: [R-PLAN]
role: BACKEND
scope: [plugins/analysis/]
sessions:
  - sessionId: 4e72dd30-877c-4d16-96f5-1cfcdc80da72
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T10:43:28.197Z
---

Implement the SPEC fields in the analysis record (P3.1, ARCH-SPEC-1 from the TASK-274 note): one package and one step with stable ids, verification, completion condition, stop reasons and batch ids; architect proposes to a revision, the owner confirms the exact text, direct agent write and stale confirmation refused, old record format still reads. Add probes and tests, keep the mask rules for other agents unchanged, repack analysis if source changes, quote commands and exit codes. Short report.
