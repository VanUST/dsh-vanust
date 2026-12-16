---
id: TASK-200
kind: task
title: "Extraction S10: audit-preset-composition.mjs to 500 lines; resolve unregistered TODO.md"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:30:32.637Z
updatedAt: 2026-12-14T12:36:22.552Z
acceptance:
  - text: "`scripts/audit-preset-composition.mjs` and each new module are ≤500 lines; before/after counts and module names quoted; behaviour, flags and `--surface-lint` output unchanged"
    done: false
  - text: "`node scripts/audit-preset-composition.mjs --surface-lint` exits 0; `node scripts/check-portability.mjs` exits 0; `node scripts/check-boundaries.mjs --check` exits 0"
    done: false
  - text: "`node scripts/check-documentation.mjs` exits 0 — the unregistered root `TODO.md` is resolved without registering it as a document (move it under notes/ as a working note if it holds content, or delete it if empty); no registered document is edited"
    done: false
  - text: "moved bodies verbatim; no module imports the entry back; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn93beb-yc58yj
nonScope: ["other scripts, plugins, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [scripts/audit-preset-composition.mjs, scripts/lib/audit-preset-composition/, TODO.md]
---

Second extraction pass, slot (j): split `scripts/audit-preset-composition.mjs` (839 lines) into modules of at most 500 lines each under `scripts/lib/audit-preset-composition/`, bodies verbatim, the entry keeping the CLI and importing them and no module importing the entry back. Also resolve the unregistered root `TODO.md` that makes `node scripts/check-documentation.mjs` exit 1: keep it as a working note under `notes/` if it has content (or delete it if empty), do not register it. Then prove `--surface-lint` exits 0, `check-portability` 25/25, `check-boundaries --check` ok and `check-documentation` exits 0. Short report.
