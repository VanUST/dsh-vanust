---
id: TASK-240
kind: task
title: "Acceptance wave: cases for R-UX and the wave's requirements (red then green)"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:45:00.497Z
updatedAt: 2026-12-14T15:18:22.610Z
acceptance:
  - text: "one automated acceptance case per accepted behaviour in `docs/cases/` (case_record), each with its real test file + exact run command, a measured wrong-product red and then the green on the current tree, the primary reqId and the other REQs named in its text, covering the wave: R-UX (panel opens with and without a projection, one draft form sends capability/acceptance and a refusal keeps input, one selection across header/list/plan/cases, case card from runs, first-row visibility/theme/keyboard/"
    done: false
  - text: "red is measured before green for every case (against a wrong-product state — previous tree or a deliberately wrong fixture on a disposable copy), not guessed; a case that cannot be automated is recorded with steps, expected outcome and the reason"
    done: false
  - text: "the case library is consistent (`lint-case-surfaces` exit 0, case gate accepts); quote the commands and exit codes; report SHORT: ≤25 lines listing case id → reqId/AC covered → red→green"
    done: false
boardId: task-mxndw6ly-403voa
nonScope: ["no product code edits; no closing of tasks (orchestrator decides)", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UX]
role: TESTER
scope: [docs/cases/, tests/, plugins/project-state-panel/test/]
---

Acceptance wave: write and measure the automated acceptance cases for the requirements the implementation wave fulfilled, in the case library `docs/cases/`. Cover R-UX (the five UX-PLAN stages: panel opens; one draft form sends capability/acceptance and a refusal keeps input; one selection across header/list/plan/cases; case card from runs; first-row visibility/theme/keyboard/axe at 1440×900 and 390×844; one read per record), R-NAV, R-NAV2, R-NAV3, R-NAV4 (500-line ceiling gate + ratchet, the extraction results), R-DRAW (diagrams gone, no agent drawing tool, map owner-only), R-MODEL (any complete provider/model for any preset, omitted falls back to the role route, architect on gpt-6.3-astra, half route refused), R-INTAKE (M1 redirect, M2 plan-item proposal + owner-only fields, G1 derived consultation), R-PLAN (parser fills architecture/data/contracts/invariants with named gaps), R-CLOSE (compact task_update, close by reference, no case_run in root), R-PROSE (prompt budget ≤4800 with the placed blocks; provenance), R-LEAN (gates). One case per accepted behaviour; a case names its real test file and exact run command, measures a wrong-product red first (previous tree or a wrong fixture on a disposable copy) and then the green; primary reqId in the case, other REQs in its text; surfaceFiles use CT-SURFACE surfaces. Where a check cannot run here (no browser/axe), say so in the case. Ensure the library is consistent (lint-case-surfaces) and quote everything. Short report with the case→REQ/AC map.
