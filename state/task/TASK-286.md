---
id: TASK-286
kind: task
title: "R-CHAIN (G1–G3, first slice): ACCEPTS/PROOF header, proof journal by case library, conformanceFor, write-time rule"
status: cancelled
revision: 5
createdAt: 2026-12-15T11:57:17.866Z
updatedAt: 2026-12-15T12:19:33.929Z
acceptance:
  - text: "a module header can declare ACCEPTS (the requirement(s) it serves) and PROOF (the check that proves it) and `conformanceFor(paths)` selects rules by task path; the proof journal (append-only) is written only by the case library, records measured runs read from the case library (never author text), and a repeat run does not duplicate an entry; analysis confirmation still accepts evidence (no change to the evidence gate)"
    done: false
  - text: "write-time check: warns first, refuses only when it can see the exact final bytes (e.g. the existing head of a new module vs its patch); refusal does not change the file; a foreign build never counts"
    done: false
  - text: "smallest first slice per ARCH-CHAIN-1 (not the whole tree): one module header + the journal writer + conformanceFor + write check; probes cover reason/journal non-duplication, foreign build refusal, refusal leaves the file unchanged; tests and gates green; quote commands and exit codes; report SHORT: ≤20 lines naming which modules adopted the header"
    done: false
boardId: task-mxonc9rm-kwnzmx
nonScope: ["no edits in plugins/analysis/, plugins/project-state/, plugins/project-state-panel/, plugins/orchestrator/lib/orch-brief.mjs or plugins/delegation-brief/", "no whole-tree header retrofit in this slice", "no restart :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: bfb02ea0-c524-4d5c-a99a-f86f03875c76
preset: backend
reqIds: [R-CHAIN]
role: BACKEND
scope: [plugins/test-cases/, plugins/proof-guard/, scripts/]
sessions:
  - sessionId: bfb02ea0-c524-4d5c-a99a-f86f03875c76
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T11:57:02.443Z
---

Implement the first slice of the G1–G3 chain (R-CHAIN, ARCH-CHAIN-1 in the TASK-274 note): module header ACCEPTS/PROOF for one module; an append-only proof journal written only by the case library from measured runs (repeat = no duplicate, foreign build never counts); conformanceFor selecting rules by task path; the write-time rule that warns first and refuses only on exact final bytes (a refusal leaves the file unchanged). Probes and tests, keep files ≤500, quote commands and exit codes. Short report.
