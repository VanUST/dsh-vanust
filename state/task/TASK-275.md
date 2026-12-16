---
id: TASK-275
kind: task
title: "P2.3: one owner for the shared documentation block + generator + byte-equality check"
status: cancelled
revision: 7
createdAt: 2026-12-15T09:57:01.046Z
updatedAt: 2026-12-16T10:49:55.548Z
acceptance:
  - text: "the shared documentation block that the preset prompts in `profile/cordis.patch.yml` repeat (about ten handwritten copies) has one owner text and one generator: the copies in the profile are emitted from the single source byte-identically, and a check fails when a copy drifts from it (red-first proof: a deliberately drifted copy makes the check exit 1; clean tree exits 0)"
    done: false
  - text: "the check is wired into `make verify` (or an existing verify target that imports the source text); the generator rewrites the copies from the owner text; the single owner text lives in one place named in the report (code constant or §7 of docs/ARCHITECTURE.md per PLAN.md:141 — if the document text is the owner, the generator reads it); prompt byte budget stays within its 4800-byte ceiling per prefix (check-prompt-budget exit 0) and the installed prompt composition reads the same text"
    done: false
  - text: "existing tests and gates stay green (`check-prompt-budget`, `check-prompt-playbooks`, `node scripts/check-file-size.mjs` exit 0, `node scripts/check-portability.mjs` exit 0 if any plugin repacked); quote commands and exit codes; report SHORT: ≤15 lines naming the copies count, the owner file and the gate"
    done: false
boardId: task-mxoj1sxk-b94d50
nonScope: ["no edits to the in-flight slots' files (panel, plan parser/analysis/test-cases, analysis record)", "no change to the prompt policy content; no new prompt rules", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DOCSRC]
role: BACKEND
scope: [profile/cordis.patch.yml, scripts/check-prompt-budget.mjs, scripts/check-prompt-playbooks.mjs, Makefile, plugins/orchestrator/lib/orch-policy.mjs, scripts/emit-shared-doc-block.mjs]
---

P2.3 (owner approved via R-DOCSRC): give the shared documentation block in the preset prompts one owner text and one generator, and add a byte-equality check so the copies in `profile/cordis.patch.yml` cannot drift. Generate the copies from the owner text; a deliberately drifted copy must fail the check (red) and the clean tree pass (green); wire the check into make verify; keep the prompt budget and existing gates green. Name the owner text location and the copy count in the report.
