---
id: TASK-216
kind: task
title: "ADDITION 7: compress the shared doc block, place ponytail blocks by role (Y2-Y4)"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:25:11.196Z
updatedAt: 2026-12-14T13:33:19.835Z
acceptance:
  - text: "the shared documentation paragraph in the policy owner (`plugins/orchestrator/lib/orch-policy.mjs`) is compressed to about 200 B without losing a rule (one registry, docs/INDEX.md, the three roles, no one-day documents), freeing room measured by `check-prompt-budget`"
    done: false
  - text: "the ponytail build block (or the core variant where the measured prefix cannot hold the full block) is in the shared generated block the code-writing presets receive (backend, ux, presenter, devops, docs, tester); the ultra sentence is in orchestrator and architect; the review block is in reviewer; research and gatherer get nothing; 'trivial changes need none' stays"
    done: false
  - text: "`node scripts/check-prompt-budget.mjs` exits 0 with max ≤ 4800 B, `check-prompt-playbooks.mjs`, `check-glossary.mjs`, `check-preset-configs.mjs`, `audit-preset-composition.mjs --surface-lint` and `make verify` exit 0; quote per-preset prefix bytes before/after and commands with exit codes"
    done: false
  - text: "actor profiles only — no behaviour/policy rule removed beyond compressing the documentation paragraph; no restart; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnb1nxm-cl69tm
nonScope: ["Y5 shortcut metric, Y6 NOTICE/DEPLOYMENT provenance, Y7 W10 amendment, ADDITION 8 economy — later slots", "no code behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: b3648cd2-a996-414b-9fd0-9c01ca6f33c9
preset: backend
reqIds: [R-PROSE]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-policy.mjs, profile/cordis.patch.yml, plugins/orchestrator/test/, plugins/orchestrator/package.json]
sessions:
  - sessionId: b3648cd2-a996-414b-9fd0-9c01ca6f33c9
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:25:05.880Z
---

ADDITION 7 Y2-Y4 with Block D: in `plugins/orchestrator/lib/orch-policy.mjs` compress the shared documentation paragraph (the 'Documentation: one registry, no drift' text, ~700 B) to about 200 B keeping every rule, then place the ponytail blocks verbatim from PLAN.md ADDITION 7 — build block (or core variant where the measured per-preset prefix cannot hold the full block) into the shared generated block for the code-writing presets (backend, ux, presenter, devops, docs, tester), the ultra sentence into orchestrator and architect, the review block into reviewer; research and gatherer stay without. Keep 'trivial changes need none'. Run check-prompt-budget (≤ 4800 B), check-prompt-playbooks, check-glossary, check-preset-configs, audit-preset-composition --surface-lint and make verify; quote per-preset prefix bytes before/after. Short report.
