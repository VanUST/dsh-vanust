---
id: TASK-124
kind: task
title: "Register the measured prompt dump and re-run the batch gates"
status: review
revision: 4
createdAt: 2026-12-14T08:53:42.465Z
updatedAt: 2026-12-14T08:54:40.514Z
acceptance:
  - text: "docs/INDEX.md carries one row for PRESET-PROMPTS.md with path, type, owner, purpose, next review date, last review date and links"
    done: false
  - text: "`node scripts/check-documentation.mjs` exits 0, or its remaining failure is quoted exactly"
    done: false
  - text: "`node scripts/check-prompt-budget.mjs` exits 0 and its eleven prefix lines name presets, not line numbers; the architect prefix byte count is quoted"
    done: false
  - text: "`node scripts/check-prompt-playbooks.mjs`, `node scripts/audit-preset-composition.mjs --surface-lint` and `node --test plugins/test-cases/test/policy-docs.test.mjs` exit 0"
    done: false
  - text: "`git diff --stat docs/INDEX.md` shows one added row"
    done: false
boardId: task-mxn1clic-jgcinw
nonScope: ["no edit outside docs/INDEX.md", "no move or rename of PRESET-PROMPTS.md", "no rewrite of the measurement's text"]
owner:
  kind: agent
  label: DOCS
  sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
preset: docs
reqIds: [R-DOC]
role: DOCS
scope: [docs/INDEX.md]
sessions:
  - sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-14T08:53:39.041Z
---

`node scripts/check-documentation.mjs` exits 1 with `document_unregistered PRESET-PROMPTS.md`: the measured prompt dump of 2026-12-14 sits at the repository root and the registry does not name it. Add ONE row to `docs/INDEX.md` that registers it — it is the measured prompt floor PLAN.md item P1.2 relies on, owner orchestrator, purpose stated in one clause — then run the doc gate and the four gates of this batch and quote each with its exit code.
