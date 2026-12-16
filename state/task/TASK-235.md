---
id: TASK-235
kind: task
title: "docs/ARCHITECTURE.md: CT-PLAN, G1 derived consultation, CT-INLINE module-level rule"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:24:35.547Z
updatedAt: 2026-12-14T14:31:08.980Z
acceptance:
  - text: "`docs/ARCHITECTURE.md` carries the CT-PLAN sentence verbatim and records G1: the consultation gate derives escalation from the scope (declared `architectureImpact: true` still consults; a scope touching the architecture/contracts/data consults without the flag; a local edit does not), in the contract and the §4 invariants row"
    done: false
  - text: "`docs/ARCHITECTURE.md` states CT-INLINE in its amended form (Y-C1): one module-level four-field block (PURPOSE/INPUTS/OUTPUTS/KEYWORDS) above the module entry and one-line why comments inside — replacing any per-symbol wording, with the check named (`scripts/check-inline-docs.mjs` and `plugins/outline/outline.mjs` PURPOSE_SECTIONS as the owners)"
    done: false
  - text: "§7 S-6 row names the analysis field mask owner that now includes the plan-item proposal mask (no stale statement); `node scripts/check-documentation.mjs` exits 0; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnd5zu8-nwmau4
nonScope: ["no code, no other document", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-PROSE]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Record the three contract texts in `docs/ARCHITECTURE.md`: (1) the CT-PLAN sentence returned by Block 2 seat A verbatim; (2) the G1 rule in the contract and the §4 invariants row now that the consultation gate derives escalation from the scope — declared `architectureImpact: true` still consults, a scope touching the architecture/contracts/data consults without the flag, a local edit does not — replacing the flag-only statement; (3) CT-INLINE in its amended Y-C1 form: one module-level four-field block (PURPOSE/INPUTS/OUTPUTS/KEYWORDS) per module above its entry, one-line why comments inside, owners `plugins/outline/outline.mjs` PURPOSE_SECTIONS and `scripts/check-inline-docs.mjs`. Keep §7 S-6 truthful about the analysis field mask. Keep the file under 24576 bytes; quote check-documentation and wc -c. Short report.
