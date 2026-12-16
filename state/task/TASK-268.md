---
id: TASK-268
kind: task
title: "R-VERDICT part 2: verdict role from the session, authority before objection, projection quarantine 0"
status: cancelled
revision: 6
createdAt: 2026-12-14T17:05:46.500Z
updatedAt: 2026-12-15T09:51:48.635Z
acceptance:
  - text: "the plan-completion verdict author role comes from the harness session (not from a caller-supplied patch field): a patch claiming the architect role from a non-architect session is refused with a named code, and the panel apply path cannot bypass the check; a probe proves both"
    done: false
  - text: "the per-requirement verdict authority is checked before the approval or objection is considered: an objection from a non-tester role is refused with the authority code (not accepted as an objection), and a tester objection still returns the requirement to work; a probe proves both"
    done: false
  - text: "state/views/index.json regenerated and shows quarantine 0; after the next journal write the projection still shows 0 (probe or test)"
    done: false
  - text: "affected suites pass and `node scripts/check-file-size.mjs` exits 0, `node scripts/check-portability.mjs` exits 0 after repacking changed plugins; quote commands and exit codes; report SHORT: ≤18 lines; product stops at the code fix (DOCS records the boundary afterwards)"
    done: false
boardId: task-mxnix95h-nznxuv
nonScope: ["no docs edits (DOCS records the boundaries after the code fix)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-VERDICT]
role: BACKEND
scope: [plugins/analysis/, plugins/test-cases/, plugins/project-state/]
---

Fix the two authority gaps and the projection the ARCHITECT closing verdict named (R-VERDICT): (1) the plan-completion verdict's author role must come from the harness session when recorded, not from the caller's patch (analysis-apply-tools.mjs:163-175) — the panel path (analysis-apply-command.mjs:223-233) must be checked too; a claimed architect role from a non-architect session is refused; (2) the per-requirement verdict authority is checked before approval or objection is considered (requirement-verdict.mjs:25-44 vs analysis-verdict-gate.mjs:12-26): a non-tester objection is refused as an authority error, a tester objection still returns the requirement to work; (3) regenerate state/views/index.json so quarantine shows 0 and verify it stays 0 after the next journal write. Add probes, keep the ceiling, repack changed plugins, quote commands and exit codes. Short report.
