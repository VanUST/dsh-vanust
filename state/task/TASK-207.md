---
id: TASK-207
kind: task
title: "Extraction S14: analysis-before-decomposition-proof.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:40:53.656Z
updatedAt: 2026-12-14T12:45:13.342Z
acceptance:
  - text: "`scripts/analysis-before-decomposition-proof.mjs` (1572) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the proof still runs and its output/exit code are identical before and after; `check-portability` exits 0 and `check-boundaries --check` exits ok"
    done: false
  - text: "moved bodies verbatim; new modules under scripts/lib/ and shipped (covered by portability); no module imports the entry back; if the block does not fit safely in one slot, stop without edits and return the measured map; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn9gmc7-d9vhh1
nonScope: ["other proofs, tests, plugins", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: fca819bf-0f2e-4023-a48c-390fd4ee6e90
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/analysis-before-decomposition-proof.mjs, scripts/lib/proofs/]
sessions:
  - sessionId: fca819bf-0f2e-4023-a48c-390fd4ee6e90
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:40:45.611Z
---

Second extraction pass, slot (n): split `scripts/analysis-before-decomposition-proof.mjs` (1 572 lines) into modules of at most 500 lines each under `scripts/lib/proofs/`, bodies verbatim, the entry keeping the run and importing them and no module importing the entry back. Prove the proof runs with identical output and exit code, and `check-portability` and `check-boundaries --check` stay green. Short report.
