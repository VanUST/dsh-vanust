---
id: TASK-208
kind: task
title: "Extraction S15: presentation-proof and independent-verification-proof to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:41:30.704Z
updatedAt: 2026-12-14T13:26:01.927Z
acceptance:
  - text: "`scripts/presentation-proof.mjs` (659) and `scripts/independent-verification-proof.mjs` (622) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "both proofs run with identical output and exit code before/after; `check-portability` exits 0 and `check-boundaries --check` exits ok"
    done: false
  - text: "moved bodies verbatim; modules under scripts/lib/presentation/ and scripts/lib/verification/ (shipped, covered by portability); no module imports an entry back; do not weaken any check; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn9hbl7-5mbu84
nonScope: ["other proofs, tests, plugins", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a28167fa-0580-4314-b5d9-0b74a94afd1c
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/presentation-proof.mjs, scripts/independent-verification-proof.mjs, scripts/lib/presentation/, scripts/lib/verification/]
sessions:
  - sessionId: a28167fa-0580-4314-b5d9-0b74a94afd1c
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:41:18.437Z
---

Second extraction pass, slot (o): split `scripts/presentation-proof.mjs` (659 lines) and `scripts/independent-verification-proof.mjs` (622 lines) into modules of at most 500 lines each under `scripts/lib/presentation/` and `scripts/lib/verification/`, bodies verbatim, the entries keeping the run and importing them and no module importing an entry back. Prove both proofs run with identical output and exit code, and `check-portability` and `check-boundaries --check` stay green. Short report.
